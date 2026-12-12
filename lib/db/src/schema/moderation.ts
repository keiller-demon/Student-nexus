import { pgTable, serial, text, timestamp, pgEnum, unique } from "drizzle-orm/pg-core";
import { usersTable } from "./auth";

export const reportTargetTypeEnum = pgEnum("report_target_type", ["post", "comment", "user"]);
export const reportStatusEnum = pgEnum("report_status", ["pending", "resolved", "dismissed"]);

export const reportsTable = pgTable("reports", {
  id: serial("id").primaryKey(),
  reporterId: text("reporter_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  targetType: reportTargetTypeEnum("target_type").notNull(),
  targetId: text("target_id").notNull(),
  reason: text("reason").notNull(),
  status: reportStatusEnum("status").notNull().default("pending"),
  resolvedById: text("resolved_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const blocksTable = pgTable("blocks", {
  id: serial("id").primaryKey(),
  blockerId: text("blocker_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  blockedId: text("blocked_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [unique().on(table.blockerId, table.blockedId)]);

export type Report = typeof reportsTable.$inferSelect;
export type Block = typeof blocksTable.$inferSelect;
