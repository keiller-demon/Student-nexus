import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";

import { eq, asc } from "drizzle-orm";
import {
  CreateOpenaiConversationBody,
  SendOpenaiMessageBody,
} from "@workspace/api-zod";
import { conversationsTable, messagesTable } from "@workspace/db";

const router: IRouter = Router();

// Only the owner may touch a conversation
router.use("/openai/conversations/:id", async (req, res, next) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const id = Number(req.params.id);
  const conv = Number.isInteger(id)
    ? await db.query.conversationsTable.findFirst({ where: eq(conversationsTable.id, id) })
    : undefined;
  if (conv?.userId !== req.user.id) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  next();
});

// GET /openai/conversations
router.get("/openai/conversations", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const conversations = await db
      .select()
      .from(conversationsTable)
      .where(eq(conversationsTable.userId, req.user.id));
    res.json(
      conversations.map((c) => ({
        id: c.id,
        title: c.title,
        createdAt: c.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    req.log.error({ err }, "Error listing AI conversations");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /openai/conversations
router.post("/openai/conversations", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const body = CreateOpenaiConversationBody.parse(req.body);
    const [conv] = await db
      .insert(conversationsTable)
      .values({ userId: req.user.id, title: body.title })
      .returning();
    res.status(201).json({
      id: conv.id,
      title: conv.title,
      createdAt: conv.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Error creating AI conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /openai/conversations/:id
router.get("/openai/conversations/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const conv = await db.query.conversationsTable.findFirst({
      where: eq(conversationsTable.id, id),
    });
    if (!conv) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const msgs = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, id))
      .orderBy(asc(messagesTable.createdAt));

    res.json({
      id: conv.id,
      title: conv.title,
      createdAt: conv.createdAt.toISOString(),
      messages: msgs.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        role: m.role,
        content: m.content,
        imageUrl: m.imageUrl ?? null,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Error getting AI conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /openai/conversations/:id
router.delete("/openai/conversations/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    await db.delete(conversationsTable).where(eq(conversationsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting AI conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /openai/conversations/:id/messages
router.get("/openai/conversations/:id/messages", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const msgs = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, id))
      .orderBy(asc(messagesTable.createdAt));
    res.json(
      msgs.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        role: m.role,
        content: m.content,
        imageUrl: m.imageUrl ?? null,
        createdAt: m.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    req.log.error({ err }, "Error listing AI messages");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /openai/conversations/:id/messages  (SSE streaming, supports vision)
router.post("/openai/conversations/:id/messages", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const body = SendOpenaiMessageBody.parse(req.body);
    const imageUrl: string | undefined = req.body.imageUrl;

    await db.insert(messagesTable).values({
      conversationId: id,
      role: "user",
      content: body.content || (imageUrl ? "Image attached" : ""),
      imageUrl: imageUrl ?? null,
    });

    const history = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, id))
      .orderBy(asc(messagesTable.createdAt));

    type OAIContentPart =
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } };

    type OAIMessage = {
      role: "system" | "user" | "assistant";
      content: string | OAIContentPart[];
    };

    const chatMessages: OAIMessage[] = history.map((m, idx) => {
      const isLast = idx === history.length - 1;
      const isUser = m.role === "user";
      if (isUser && isLast && m.imageUrl) {
        const parts: OAIContentPart[] = [];
        if (m.content) parts.push({ type: "text", text: m.content });
        parts.push({ type: "image_url", image_url: { url: m.imageUrl } });
        return { role: "user", content: parts };
      }
      return { role: m.role as "user" | "assistant", content: m.content };
    });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const model = process.env.AI_MODEL ?? "gemini-3.8-flash";

    const stream = await openai.chat.completions.create({
      model,
      max_completion_tokens: 4096,
      messages: [
        {
          role: "system",
          content:
            "You are a helpful AI study assistant. You help students understand concepts, solve problems, and learn effectively. Be clear, concise, and encouraging. When an image is provided, analyze it carefully and help the student understand it.",
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(chatMessages as any[]),
      ],
      stream: true,
    });

    let fullResponse = "";
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    await db.insert(messagesTable).values({
      conversationId: id,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Error sending AI message");
    res.write(`data: ${JSON.stringify({ error: "AI error" })}\n\n`);
    res.end();
  }
});

export default router;
