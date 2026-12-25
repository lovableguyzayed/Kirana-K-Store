import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * People who asked for their account to be deleted, by phone number (last 10
 * digits). The row goes away when the request is withdrawn or carried out:
 * see "Delete an account" in DEPLOYMENT.md.
 */
export const deletionRequestsTable = pgTable("deletion_requests", {
  phone: text("phone").primaryKey(),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();
