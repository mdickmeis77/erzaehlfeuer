ALTER TABLE "campaigns" ADD COLUMN "stream_token" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "stream_scene_id" uuid;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "stream_recap" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_stream_token_unique" UNIQUE("stream_token");