import { sql } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import app from "./app";
import { logger } from "./lib/logger";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

// Grants admin to the account named in ADMIN_EMAIL, if it has signed up.
async function promoteConfiguredAdmin(): Promise<void> {
  const email = process.env["ADMIN_EMAIL"]?.trim().toLowerCase();
  if (!email) return;

  try {
    const updated = await db
      .update(usersTable)
      .set({ isAdmin: true })
      .where(sql`lower(${usersTable.email}) = ${email}`)
      .returning({ id: usersTable.id });

    if (updated.length > 0) {
      logger.info({ email }, "Admin access granted via ADMIN_EMAIL");
    } else {
      logger.warn({ email }, "ADMIN_EMAIL matches no signed-up user");
    }
  } catch (err) {
    logger.error({ err }, "Failed to apply ADMIN_EMAIL");
  }
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  void promoteConfiguredAdmin();
});
