import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { db } from "@workspace/db";
import { reportsTable, usersTable, postsTable, commentsTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, req.user.id),
  });
  if (!user?.isAdmin) {
    res.status(403).json({ error: "Forbidden: admin access required" });
    return;
  }
  next();
}

// GET /admin/reports
router.get("/admin/reports", requireAdmin, async (req, res) => {
  try {
    const status = (req.query.status as string) || "pending";
    const reports = await db
      .select()
      .from(reportsTable)
      .where(status === "all" ? undefined : eq(reportsTable.status, status as "pending" | "resolved" | "dismissed"))
      .orderBy(desc(reportsTable.createdAt))
      .limit(100);

    const enriched = await Promise.all(
      reports.map(async (report) => {
        const reporter = await db.query.usersTable.findFirst({
          where: eq(usersTable.id, report.reporterId),
        });
        return {
          ...report,
          reporter: reporter
            ? {
                id: reporter.id,
                displayName:
                  [reporter.firstName, reporter.lastName].filter(Boolean).join(" ") ||
                  reporter.email ||
                  "Student",
              }
            : { id: report.reporterId, displayName: "Student" },
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Error listing reports");
    res.status(500).json({ error: "Internal server error" });
  }
});

const ResolveReportBody = z.object({
  action: z.enum(["dismiss", "delete", "ban"]),
});

// POST /admin/reports/:id/resolve
router.post("/admin/reports/:id/resolve", requireAdmin, async (req, res) => {
  try {
    const reportId = parseInt(String(req.params.id));
    const body = ResolveReportBody.parse(req.body);

    const report = await db.query.reportsTable.findFirst({
      where: eq(reportsTable.id, reportId),
    });

    if (!report) {
      res.status(404).json({ error: "Report not found" });
      return;
    }

    if (body.action === "delete") {
      if (report.targetType === "post") {
        await db.delete(postsTable).where(eq(postsTable.id, parseInt(report.targetId)));
      } else if (report.targetType === "comment") {
        await db.delete(commentsTable).where(eq(commentsTable.id, parseInt(report.targetId)));
      } else if (report.targetType === "user") {
        // soft-ban instead
        await db.update(usersTable).set({ isBanned: true }).where(eq(usersTable.id, report.targetId));
      }
    } else if (body.action === "ban" && report.targetType === "user") {
      await db.update(usersTable).set({ isBanned: true }).where(eq(usersTable.id, report.targetId));
    }

    const [updated] = await db
      .update(reportsTable)
      .set({
        status: body.action === "dismiss" ? "dismissed" : "resolved",
        resolvedById: req.user!.id,
        resolvedAt: new Date(),
      })
      .where(eq(reportsTable.id, reportId))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Error resolving report");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /admin/users
router.get("/admin/users", requireAdmin, async (req, res) => {
  try {
    const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt)).limit(200);
    res.json(
      users.map((u) => ({
        id: u.id,
        displayName: [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email || "Student",
        email: u.email,
        isAdmin: u.isAdmin,
        isBanned: u.isBanned,
        createdAt: u.createdAt,
      }))
    );
  } catch (err) {
    req.log.error({ err }, "Error listing users");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /admin/users/:id/ban
router.post("/admin/users/:id/ban", requireAdmin, async (req, res) => {
  try {
    const userId = String(req.params.id);
    await db.update(usersTable).set({ isBanned: true }).where(eq(usersTable.id, userId));
    res.json({ isBanned: true });
  } catch (err) {
    req.log.error({ err }, "Error banning user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /admin/users/:id/ban
router.delete("/admin/users/:id/ban", requireAdmin, async (req, res) => {
  try {
    const userId = String(req.params.id);
    await db.update(usersTable).set({ isBanned: false }).where(eq(usersTable.id, userId));
    res.json({ isBanned: false });
  } catch (err) {
    req.log.error({ err }, "Error unbanning user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /admin/users/:id/make-admin
router.post("/admin/users/:id/make-admin", requireAdmin, async (req, res) => {
  try {
    const userId = String(req.params.id);
    await db.update(usersTable).set({ isAdmin: true }).where(eq(usersTable.id, userId));
    res.json({ isAdmin: true });
  } catch (err) {
    req.log.error({ err }, "Error promoting user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /admin/check — returns 200 if admin, 403 if not
router.get("/admin/check", requireAdmin, (_req, res) => {
  res.json({ isAdmin: true });
});

export default router;
