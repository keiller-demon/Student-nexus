import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  postsTable,
  postLikesTable,
  postSavesTable,
  usersTable,
  commentsTable,
} from "@workspace/db";
import { eq, desc, sql, and } from "drizzle-orm";
import {
  CreatePostBody,
  ListPostsQueryParams,
} from "@workspace/api-zod";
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

async function enrichPost(
  post: typeof postsTable.$inferSelect,
  userId: string | undefined,
) {
  const author = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, post.authorId),
  });

  let liked = false;
  let saved = false;

  if (userId) {
    const like = await db.query.postLikesTable.findFirst({
      where: and(
        eq(postLikesTable.postId, post.id),
        eq(postLikesTable.userId, userId),
      ),
    });
    const save = await db.query.postSavesTable.findFirst({
      where: and(
        eq(postSavesTable.postId, post.id),
        eq(postSavesTable.userId, userId),
      ),
    });
    liked = !!like;
    saved = !!save;
  }

  return {
    ...post,
    imageUrl: post.imageUrl ?? null,
    author: author ? authorSummary(author) : { id: post.authorId, displayName: "Student", profileImageUrl: null },
    liked,
    saved,
  };
}

// GET /posts
router.get("/posts", async (req, res) => {
  try {
    const params = ListPostsQueryParams.parse(req.query);
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const offset = (page - 1) * limit;

    const posts = await db
      .select()
      .from(postsTable)
      .orderBy(desc(postsTable.createdAt))
      .limit(limit)
      .offset(offset);

    const userId = req.isAuthenticated() ? req.user.id : undefined;
    const enriched = await Promise.all(posts.map((p) => enrichPost(p, userId)));

    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(postsTable);
    const total = Number(countResult[0]?.count ?? 0);

    res.json({ posts: enriched, total, page, limit });
  } catch (err) {
    req.log.error({ err }, "Error listing posts");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /posts
router.post("/posts", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const body = CreatePostBody.parse(req.body);
    const [post] = await db
      .insert(postsTable)
      .values({ authorId: req.user.id, ...body })
      .returning();
    const enriched = await enrichPost(post, req.user.id);
    res.status(201).json(enriched);
  } catch (err) {
    req.log.error({ err }, "Error creating post");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /posts/saved
router.get("/posts/saved", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const saves = await db
      .select({ postId: postSavesTable.postId })
      .from(postSavesTable)
      .where(eq(postSavesTable.userId, req.user.id));

    const postIds = saves.map((s) => s.postId);
    if (postIds.length === 0) {
      res.json([]);
      return;
    }

    const posts = await db
      .select()
      .from(postsTable)
      .where(sql`${postsTable.id} = ANY(${sql.raw(`ARRAY[${postIds.join(",")}]::int[]`)})`)
      .orderBy(desc(postsTable.createdAt));

    const enriched = await Promise.all(posts.map((p) => enrichPost(p, req.user.id)));
    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Error listing saved posts");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /posts/trending
router.get("/posts/trending", async (req, res) => {
  try {
    const posts = await db
      .select()
      .from(postsTable)
      .orderBy(desc(postsTable.likeCount), desc(postsTable.createdAt))
      .limit(20);

    const userId = req.isAuthenticated() ? req.user.id : undefined;
    const enriched = await Promise.all(posts.map((p) => enrichPost(p, userId)));
    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Error listing trending posts");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /posts/:id
router.get("/posts/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const post = await db.query.postsTable.findFirst({
      where: eq(postsTable.id, id),
    });
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    const userId = req.isAuthenticated() ? req.user.id : undefined;
    const enriched = await enrichPost(post, userId);

    const comments = await db
      .select()
      .from(commentsTable)
      .where(and(eq(commentsTable.postId, id), eq(commentsTable.hidden, false)))
      .orderBy(commentsTable.createdAt);

    const enrichedComments = await Promise.all(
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

    res.json({ ...enriched, comments: enrichedComments });
  } catch (err) {
    req.log.error({ err }, "Error getting post");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /posts/:id — own post or admin
router.delete("/posts/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const post = await db.query.postsTable.findFirst({ where: eq(postsTable.id, id) });
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    const currentUser = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.user.id) });
    if (post.authorId !== req.user.id && !currentUser?.isAdmin) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    await db.delete(postsTable).where(eq(postsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting post");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /posts/:id/like
router.post("/posts/:id/like", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const postId = parseInt(req.params.id);
    const existing = await db.query.postLikesTable.findFirst({
      where: and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, req.user.id)),
    });

    if (existing) {
      await db.delete(postLikesTable).where(eq(postLikesTable.id, existing.id));
      await db.update(postsTable).set({ likeCount: sql`${postsTable.likeCount} - 1` }).where(eq(postsTable.id, postId));
      const post = await db.query.postsTable.findFirst({ where: eq(postsTable.id, postId) });
      res.json({ liked: false, likeCount: post?.likeCount ?? 0 });
    } else {
      await db.insert(postLikesTable).values({ postId, userId: req.user.id });
      await db.update(postsTable).set({ likeCount: sql`${postsTable.likeCount} + 1` }).where(eq(postsTable.id, postId));
      const post = await db.query.postsTable.findFirst({ where: eq(postsTable.id, postId) });

      if (post && post.authorId !== req.user.id) {
        const actor = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.user.id) });
        const actorName = actor ? ([actor.firstName, actor.lastName].filter(Boolean).join(" ") || "Someone") : "Someone";
        await createNotification({
          userId: post.authorId,
          type: "like",
          actorId: req.user.id,
          postId,
          message: `${actorName} liked your post`,
        });
      }

      res.json({ liked: true, likeCount: post?.likeCount ?? 0 });
    }
  } catch (err) {
    req.log.error({ err }, "Error toggling like");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /posts/:id/save
router.post("/posts/:id/save", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const postId = parseInt(req.params.id);
    const existing = await db.query.postSavesTable.findFirst({
      where: and(eq(postSavesTable.postId, postId), eq(postSavesTable.userId, req.user.id)),
    });

    if (existing) {
      await db.delete(postSavesTable).where(eq(postSavesTable.id, existing.id));
      await db.update(postsTable).set({ saveCount: sql`${postsTable.saveCount} - 1` }).where(eq(postsTable.id, postId));
      const post = await db.query.postsTable.findFirst({ where: eq(postsTable.id, postId) });
      res.json({ saved: false, saveCount: post?.saveCount ?? 0 });
    } else {
      await db.insert(postSavesTable).values({ postId, userId: req.user.id });
      await db.update(postsTable).set({ saveCount: sql`${postsTable.saveCount} + 1` }).where(eq(postsTable.id, postId));
      const post = await db.query.postsTable.findFirst({ where: eq(postsTable.id, postId) });
      res.json({ saved: true, saveCount: post?.saveCount ?? 0 });
    }
  } catch (err) {
    req.log.error({ err }, "Error toggling save");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
