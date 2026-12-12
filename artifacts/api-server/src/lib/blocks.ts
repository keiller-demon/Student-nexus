import { db, blocksTable } from "@workspace/db";
import { and, eq, or } from "drizzle-orm";

/** True if either user has blocked the other. */
export async function isBlocked(a: string, b: string): Promise<boolean> {
  const row = await db.query.blocksTable.findFirst({
    where: or(
      and(eq(blocksTable.blockerId, a), eq(blocksTable.blockedId, b)),
      and(eq(blocksTable.blockerId, b), eq(blocksTable.blockedId, a)),
    ),
  });
  return !!row;
}
