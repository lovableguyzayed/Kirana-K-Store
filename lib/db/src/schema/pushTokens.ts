import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Phones that ring for a shopkeeper's new orders. One row per installed app. */
export const pushTokensTable = pgTable(
  "push_tokens",
  {
    // Expo push token, which identifies the app on one phone.
    token: text("token").primaryKey(),
    // Last 10 digits of the shopkeeper signed in there; matches
    // shops.owner_phone.
    phone: text("phone").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("push_tokens_phone_idx").on(t.phone)],
).enableRLS();
