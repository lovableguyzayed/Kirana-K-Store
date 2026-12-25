import {
  boolean,
  doublePrecision,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const shopsTable = pgTable("shops", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  address: text("address").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  rating: doublePrecision("rating").notNull().default(0),
  // Stored as "HH:MM" 24h strings, matching the app's display format.
  openTime: text("open_time").notNull(),
  closeTime: text("close_time").notNull(),
  isOpen: boolean("is_open").notNull().default(true),
  // Straight-line distance the shop delivers to.
  deliveryRadiusKm: doublePrecision("delivery_radius_km").notNull().default(3),
  categories: text("categories").array().notNull(),
  image: text("image"),
  // Last 10 digits of the owner's phone. Null for the seeded demo shops,
  // which anyone may manage while REQUIRE_AUTH is off, and "deleted:<shop id>"
  // once the owner's account has been deleted.
  ownerPhone: text("owner_phone").unique(),
  ownerName: text("owner_name"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}).enableRLS();

export const insertShopSchema = createInsertSchema(shopsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertShop = z.infer<typeof insertShopSchema>;
export type Shop = typeof shopsTable.$inferSelect;
