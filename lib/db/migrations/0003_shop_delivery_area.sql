ALTER TABLE "shops" ADD COLUMN "delivery_radius_km" double precision DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "distance_km" double precision;