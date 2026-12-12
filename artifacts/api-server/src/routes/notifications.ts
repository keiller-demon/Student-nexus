import { Router, type IRouter } from "express";
import { db, notificationsTable, usersTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";

const router: IRouter = Router();

// GET /notifications
router.get("/notifications", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const notifications = await db
      .select()
      .from(notificationsTable)
      .where(eq(notificationsTable.userId, req.user.id))
      .orderBy(desc(notificationsTable.createdAt))
      .limit(50);

    const enriched = await Promise.all(
      notifications.map(async (n) => {
        const actor = await db.query.usersTable.findFirst({
          where: eq(usersTable.id, n.actorId),
        });
        const actorName = actor
          ? [actor.firstName, actor.lastName].filter(Boolean).join(" ") || "Student"
          : "Someone";
        return {
          id: n.id,
          type: n.type,
          actorId: n.actorId,
          actorName,
          actorAvatar: actor?.profileImageUrl ?? null,
          postId: n.postId,
          message: n.message,
          read: n.read,
          createdAt: n.createdAt.toISOString(),
        };
      }),
    );

    const unreadCount = enriched.filter((n) => !n.read).length;
    res.json({ notifications: enriched, unreadCount });
  } catch (err) {
    req.log.error({ err }, "Error listing notifications");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /notifications/read-all
router.post("/notifications/read-all", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    await db
      .update(notificationsTable)
      .set({ read: true })
      .where(and(eq(notificationsTable.userId, req.user.id), eq(notificationsTable.read, false)));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Error marking all notifications read");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /notifications/:id/read
router.post("/notifications/:id/read", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    await db
      .update(notificationsTable)
      .set({ read: true })
      .where(and(eq(notificationsTable.id, id), eq(notificationsTable.userId, req.user.id)));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Error marking notification read");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
