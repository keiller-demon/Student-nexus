import { db, notificationsTable } from "@workspace/db";
import { isBlocked } from "./blocks";
import type { Notification } from "@workspace/db";

export type NotificationType = "like" | "comment" | "message" | "report";

export async function createNotification({
  userId,
  type,
  actorId,
  postId,
  message,
}: {
  userId: string;
  type: NotificationType;
  actorId: string;
  postId?: number;
  message: string;
}): Promise<void> {
  if (userId === actorId) return;
  try {
    if (await isBlocked(userId, actorId)) return;
    await db.insert(notificationsTable).values({ userId, type, actorId, postId, message });
  } catch {
    // Notifications are non-critical — swallow errors
  }
}

export type { Notification };
