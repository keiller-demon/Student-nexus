import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  chatConversationsTable,
  chatParticipantsTable,
  chatMessagesTable,
  usersTable,
} from "@workspace/db";
import { eq, desc, and, sql, inArray } from "drizzle-orm";
import { CreateChatConversationBody, SendChatMessageBody } from "@workspace/api-zod";
import { isBlocked } from "../lib/blocks";
import { createNotification } from "../lib/notifications";

const router: IRouter = Router();

function authorSummary(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    displayName:
      [user.firstName, user.lastName].filter(Boolean).join(" ") ||
      "Student",
    profileImageUrl: user.profileImageUrl ?? null,
  };
}

// Only participants may read or write a conversation
router.use("/chat/conversations/:id", async (req, res, next) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const id = Number(req.params.id);
  const member = Number.isInteger(id)
    ? await db.query.chatParticipantsTable.findFirst({
        where: and(eq(chatParticipantsTable.conversationId, id), eq(chatParticipantsTable.userId, req.user.id)),
      })
    : undefined;
  if (!member) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  next();
});

// GET /chat/conversations
router.get("/chat/conversations", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const participations = await db
      .select({ conversationId: chatParticipantsTable.conversationId })
      .from(chatParticipantsTable)
      .where(eq(chatParticipantsTable.userId, req.user.id));

    const convIds = participations.map((p) => p.conversationId);
    if (convIds.length === 0) {
      res.json([]);
      return;
    }

    const conversations = await db
      .select()
      .from(chatConversationsTable)
      .where(sql`${chatConversationsTable.id} = ANY(${sql.raw(`ARRAY[${convIds.join(",")}]::int[]`)})`)
      .orderBy(desc(chatConversationsTable.createdAt));

    const enriched = await Promise.all(
      conversations.map(async (conv) => {
        const participants = await db
          .select()
          .from(chatParticipantsTable)
          .where(eq(chatParticipantsTable.conversationId, conv.id));

        const participantIds = participants.map((p) => p.userId);
        const otherUserId = participantIds.find((id) => id !== req.user!.id);

        let otherUser = { id: otherUserId ?? "", displayName: "Student", profileImageUrl: null as string | null };
        if (otherUserId) {
          const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, otherUserId) });
          if (user) otherUser = authorSummary(user);
        }

        const lastMsg = await db
          .select()
          .from(chatMessagesTable)
          .where(eq(chatMessagesTable.conversationId, conv.id))
          .orderBy(desc(chatMessagesTable.createdAt))
          .limit(1);

        return {
          id: conv.id,
          participantIds,
          otherUser,
          lastMessage: lastMsg[0]?.content ?? null,
          lastMessageAt: lastMsg[0]?.createdAt?.toISOString() ?? null,
          createdAt: conv.createdAt.toISOString(),
        };
      }),
    );

    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Error listing chat conversations");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /chat/conversations
router.post("/chat/conversations", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const body = CreateChatConversationBody.parse(req.body);

    const me = req.user.id;
    const otherUser = await db.query.usersTable.findFirst({ where: eq(usersTable.id, body.recipientId) });
    if (!otherUser || otherUser.id === me) {
      res.status(400).json({ error: "Invalid recipient" });
      return;
    }
    if (await isBlocked(me, otherUser.id)) {
      res.status(403).json({ error: "You can't message this user" });
      return;
    }

    // Reuse the existing chat with this person if there is one
    const mine = await db.select().from(chatParticipantsTable).where(eq(chatParticipantsTable.userId, me));
    const shared = mine.length
      ? await db.query.chatParticipantsTable.findFirst({
          where: and(
            eq(chatParticipantsTable.userId, otherUser.id),
            inArray(chatParticipantsTable.conversationId, mine.map((p) => p.conversationId)),
          ),
        })
      : undefined;
    let conv = shared
      ? await db.query.chatConversationsTable.findFirst({ where: eq(chatConversationsTable.id, shared.conversationId) })
      : undefined;
    if (!conv) {
      [conv] = await db.insert(chatConversationsTable).values({}).returning();
      await db.insert(chatParticipantsTable).values([
        { conversationId: conv.id, userId: me },
        { conversationId: conv.id, userId: otherUser.id },
      ]);
    }

    res.status(201).json({
      id: conv.id,
      participantIds: [req.user.id, body.recipientId],
      otherUser: authorSummary(otherUser),
      lastMessage: null,
      lastMessageAt: null,
      createdAt: conv.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Error creating chat conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /chat/conversations/:id/messages
router.get("/chat/conversations/:id/messages", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const messages = await db
      .select()
      .from(chatMessagesTable)
      .where(eq(chatMessagesTable.conversationId, id))
      .orderBy(chatMessagesTable.createdAt);

    res.json(messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })));
  } catch (err) {
    req.log.error({ err }, "Error listing chat messages");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /chat/conversations/:id/messages
router.post("/chat/conversations/:id/messages", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const conversationId = parseInt(req.params.id);
    const body = SendChatMessageBody.parse(req.body);

    const others = await db.select().from(chatParticipantsTable).where(eq(chatParticipantsTable.conversationId, conversationId));
    const other = others.find((p) => p.userId !== req.user!.id);
    if (other && (await isBlocked(req.user.id, other.userId))) {
      res.status(403).json({ error: "You can't message this user" });
      return;
    }

    const [message] = await db
      .insert(chatMessagesTable)
      .values({ conversationId, senderId: req.user.id, content: body.content })
      .returning();

    // Notify the other participant
    const participants = await db
      .select()
      .from(chatParticipantsTable)
      .where(eq(chatParticipantsTable.conversationId, conversationId));

    const recipientId = participants.find((p) => p.userId !== req.user!.id)?.userId;
    if (recipientId) {
      const actor = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.user.id) });
      const actorName = actor ? ([actor.firstName, actor.lastName].filter(Boolean).join(" ") || "Someone") : "Someone";
      await createNotification({
        userId: recipientId,
        type: "message",
        actorId: req.user.id,
        message: `${actorName} sent you a message`,
      });
    }

    res.status(201).json({ ...message, createdAt: message.createdAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Error sending chat message");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
