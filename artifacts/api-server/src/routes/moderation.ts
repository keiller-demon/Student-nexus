import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { reportsTable, blocksTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { createNotification } from "../lib/notifications";

const router: IRouter = Router();

const ReportBody = z.object({
  reason: z.string().min(1).max(500),
});

// POST /posts/:id/report
router.post("/posts/:id/report", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const body = ReportBody.parse(req.body);
    const [report] = await db.insert(reportsTable).values({
      reporterId: req.user.id,
      targetType: "post",
      targetId: req.params.id,
      reason: body.reason,
    }).returning();
    
    // Notify all admins
    const admins = await db.query.usersTable.findMany({
      where: (table, { eq }) => eq(table.isAdmin, true),
    });
    for (const admin of admins) {
      await createNotification({
        userId: admin.id,
        type: "report",
        actorId: req.user.id,
        message: `New post report: "${body.reason.substring(0, 50)}${body.reason.length > 50 ? "..." : ""}"`,
      });
    }
    
    res.status(201).json(report);
  } catch (err) {
    req.log.error({ err }, "Error reporting post");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /comments/:id/report
router.post("/comments/:id/report", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const body = ReportBody.parse(req.body);
    const [report] = await db.insert(reportsTable).values({
      reporterId: req.user.id,
      targetType: "comment",
      targetId: req.params.id,
      reason: body.reason,
    }).returning();
    
    // Notify all admins
    const admins = await db.query.usersTable.findMany({
      where: (table, { eq }) => eq(table.isAdmin, true),
    });
    for (const admin of admins) {
      await createNotification({
        userId: admin.id,
        type: "report",
        actorId: req.user.id,
        message: `New comment report: "${body.reason.substring(0, 50)}${body.reason.length > 50 ? "..." : ""}"`,
      });
    }
    
    res.status(201).json(report);
  } catch (err) {
    req.log.error({ err }, "Error reporting comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /users/:id/report
router.post("/users/:id/report", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const body = ReportBody.parse(req.body);
    const [report] = await db.insert(reportsTable).values({
      reporterId: req.user.id,
      targetType: "user",
      targetId: req.params.id,
      reason: body.reason,
    }).returning();
    
    // Notify all admins
    const admins = await db.query.usersTable.findMany({
      where: (table, { eq }) => eq(table.isAdmin, true),
    });
    for (const admin of admins) {
      await createNotification({
        userId: admin.id,
        type: "report",
        actorId: req.user.id,
        message: `New user report: "${body.reason.substring(0, 50)}${body.reason.length > 50 ? "..." : ""}"`,
      });
    }
    
    res.status(201).json(report);
  } catch (err) {
    req.log.error({ err }, "Error reporting user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /users/:id/block
router.post("/users/:id/block", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const blockedId = req.params.id;
  if (blockedId === req.user.id) {
    res.status(400).json({ error: "Cannot block yourself" });
    return;
  }
  try {
    const existing = await db.query.blocksTable.findFirst({
      where: and(eq(blocksTable.blockerId, req.user.id), eq(blocksTable.blockedId, blockedId)),
    });
    if (existing) {
      res.json({ blocked: true });
      return;
    }
    await db.insert(blocksTable).values({ blockerId: req.user.id, blockedId });
    res.status(201).json({ blocked: true });
  } catch (err) {
    req.log.error({ err }, "Error blocking user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /users/:id/block
router.delete("/users/:id/block", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    await db.delete(blocksTable).where(
      and(eq(blocksTable.blockerId, req.user.id), eq(blocksTable.blockedId, req.params.id))
    );
    res.json({ blocked: false });
  } catch (err) {
    req.log.error({ err }, "Error unblocking user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /users/:id/block - check if current user has blocked this user
router.get("/users/:id/block", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.json({ blocked: false });
    return;
  }
  try {
    const existing = await db.query.blocksTable.findFirst({
      where: and(eq(blocksTable.blockerId, req.user.id), eq(blocksTable.blockedId, req.params.id)),
    });
    res.json({ blocked: !!existing });
  } catch (err) {
    req.log.error({ err }, "Error checking block status");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
