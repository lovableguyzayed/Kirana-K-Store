CREATE TABLE "push_tokens" (
	"token" text PRIMARY KEY NOT NULL,
	"phone" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "push_tokens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "push_tokens_phone_idx" ON "push_tokens" USING btree ("phone");