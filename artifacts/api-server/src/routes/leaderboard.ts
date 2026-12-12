import { Router, type IRouter } from "express";
import { db, usersTable, postsTable, commentsTable } from "@workspace/db";
import { eq, sql, count } from "drizzle-orm";

const router: IRouter = Router();

// GET /leaderboard
router.get("/leaderboard", async (req, res) => {
  try {
    const postCounts = await db
      .select({ userId: postsTable.authorId, count: count() })
      .from(postsTable)
      .groupBy(postsTable.authorId);

    const commentCounts = await db
      .select({ userId: commentsTable.authorId, count: count() })
      .from(commentsTable)
      .groupBy(commentsTable.authorId);

    const scoreMap = new Map<string, { posts: number; comments: number }>();

    for (const row of postCounts) {
      const entry = scoreMap.get(row.userId) ?? { posts: 0, comments: 0 };
      entry.posts = row.count;
      scoreMap.set(row.userId, entry);
    }
    for (const row of commentCounts) {
      const entry = scoreMap.get(row.userId) ?? { posts: 0, comments: 0 };
      entry.comments = row.count;
      scoreMap.set(row.userId, entry);
    }

    if (scoreMap.size === 0) {
      res.json([]);
      return;
    }

    const userIds = Array.from(scoreMap.keys());
    const users = await db
      .select()
      .from(usersTable)
      .where(sql`${usersTable.id} = ANY(${sql.raw(`ARRAY[${userIds.map((id) => `'${id}'`).join(",")}]::text[]`)})`)

    const ranked = users
      .map((user) => {
        const scores = scoreMap.get(user.id) ?? { posts: 0, comments: 0 };
        const totalScore = scores.posts + scores.comments;
        return {
          id: user.id,
          displayName:
            [user.firstName, user.lastName].filter(Boolean).join(" ") ||
            "Student",
          profileImageUrl: user.profileImageUrl ?? null,
          postCount: scores.posts,
          commentCount: scores.comments,
          totalScore,
        };
      })
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 100)
      .map((user, index) => ({ ...user, rank: index + 1 }));

    res.json(ranked);
  } catch (err) {
    req.log.error({ err }, "Error fetching leaderboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
