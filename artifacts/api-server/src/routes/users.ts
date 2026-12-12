import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, postsTable, postLikesTable, postSavesTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";

const router: IRouter = Router();

// GET /users/:id
router.get("/users/:id", async (req, res) => {
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, req.params.id),
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const postCountResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(postsTable)
      .where(eq(postsTable.authorId, req.params.id));

    const postCount = Number(postCountResult[0]?.count ?? 0);

    res.json({
      id: user.id,
      displayName:
        [user.firstName, user.lastName].filter(Boolean).join(" ") ||
        "Student",
      profileImageUrl: user.profileImageUrl ?? null,
      bio: null,
      postCount,
      isAdmin: user.isAdmin,
      isBanned: user.isBanned,
      createdAt: user.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Error getting user profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /users/:id/posts
router.get("/users/:id/posts", async (req, res) => {
  try {
    const userId = req.params.id;
    const posts = await db
      .select()
      .from(postsTable)
      .where(eq(postsTable.authorId, userId))
      .orderBy(desc(postsTable.createdAt));

    const author = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    });

    const authorSummary = author
      ? {
          id: author.id,
          displayName:
            [author.firstName, author.lastName].filter(Boolean).join(" ") ||
            "Student",
          profileImageUrl: author.profileImageUrl ?? null,
        }
      : { id: userId, displayName: "Student", profileImageUrl: null };

    const currentUserId = req.isAuthenticated() ? req.user.id : undefined;

    const enriched = await Promise.all(
      posts.map(async (post) => {
        let liked = false;
        let saved = false;
        if (currentUserId) {
          const [like, save] = await Promise.all([
            db.query.postLikesTable.findFirst({
              where: (t, { and, eq }) => and(eq(t.postId, post.id), eq(t.userId, currentUserId)),
            }),
            db.query.postSavesTable.findFirst({
              where: (t, { and, eq }) => and(eq(t.postId, post.id), eq(t.userId, currentUserId)),
            }),
          ]);
          liked = !!like;
          saved = !!save;
        }
        return { ...post, imageUrl: post.imageUrl ?? null, author: authorSummary, liked, saved };
      }),
    );

    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Error listing user posts");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
