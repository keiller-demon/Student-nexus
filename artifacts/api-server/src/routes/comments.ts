import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { commentsTable, postsTable, usersTable } from "@workspace/db";
import { eq, asc, sql, and } from "drizzle-orm";
import { CreateCommentBody } from "@workspace/api-zod";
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

// GET /posts/:id/comments
router.get("/posts/:id/comments", async (req, res) => {
  try {
    const postId = parseInt(req.params.id);
    const comments = await db
      .select()
      .from(commentsTable)
      .where(and(eq(commentsTable.postId, postId), eq(commentsTable.hidden, false)))
      .orderBy(asc(commentsTable.createdAt));

    const enriched = await Promise.all(
      comments.map(async (c) => {
        const author = await db.query.usersTable.findFirst({
          where: eq(usersTable.id, c.authorId),
        });
        return {
          ...c,
          author: author ? authorSummary(author) : { id: c.authorId, displayName: "Student", profileImageUrl: null },
        };
      }),
    );

    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Error listing comments");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /posts/:id/comments
router.post("/posts/:id/comments", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const postId = parseInt(req.params.id);
    const body = CreateCommentBody.parse(req.body);

    const target = await db.query.postsTable.findFirst({ where: eq(postsTable.id, postId) });
    if (target && (await isBlocked(req.user.id, target.authorId))) {
      res.status(403).json({ error: "You can't comment on this post" });
      return;
    }

    const [comment] = await db
      .insert(commentsTable)
      .values({ postId, authorId: req.user.id, content: body.content })
      .returning();

    await db
      .update(postsTable)
      .set({ commentCount: sql`${postsTable.commentCount} + 1` })
      .where(eq(postsTable.id, postId));

    const author = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, req.user.id),
    });

    // Fire notification to post author
    const post = await db.query.postsTable.findFirst({ where: eq(postsTable.id, postId) });
    if (post && post.authorId !== req.user.id) {
      const actorName = author ? ([author.firstName, author.lastName].filter(Boolean).join(" ") || "Someone") : "Someone";
      await createNotification({
        userId: post.authorId,
        type: "comment",
        actorId: req.user.id,
        postId,
        message: `${actorName} commented on your post`,
      });
    }

    res.status(201).json({
      ...comment,
      author: author ? authorSummary(author) : { id: req.user.id, displayName: "Student", profileImageUrl: null },
    });
  } catch (err) {
    req.log.error({ err }, "Error creating comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /comments/:id — own comment or admin
router.delete("/comments/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const commentId = parseInt(req.params.id);

    const comment = await db.query.commentsTable.findFirst({
      where: eq(commentsTable.id, commentId),
    });

    if (!comment) {
      res.status(404).json({ error: "Comment not found" });
      return;
    }

    const currentUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, req.user.id),
    });

    if (comment.authorId !== req.user.id && !currentUser?.isAdmin) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    await db.delete(commentsTable).where(eq(commentsTable.id, commentId));

    // Decrement comment count
    await db
      .update(postsTable)
      .set({ commentCount: sql`GREATEST(${postsTable.commentCount} - 1, 0)` })
      .where(eq(postsTable.id, comment.postId));

    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /comments/:id/hide — admin only
router.post("/comments/:id/hide", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const currentUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, req.user.id),
    });
    if (!currentUser?.isAdmin) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const commentId = parseInt(req.params.id);
    await db.update(commentsTable).set({ hidden: true }).where(eq(commentsTable.id, commentId));
    res.json({ hidden: true });
  } catch (err) {
    req.log.error({ err }, "Error hiding comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
