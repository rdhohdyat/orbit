CREATE TYPE "public"."github_review_state" AS ENUM('approved', 'changes_requested');--> statement-breakpoint
ALTER TYPE "public"."issue_transition_source" ADD VALUE 'github';--> statement-breakpoint
ALTER TABLE "github_pull_requests" ADD COLUMN "review_state" "github_review_state";--> statement-breakpoint
ALTER TABLE "issue_transitions" ADD COLUMN "webhook_event_id" uuid;--> statement-breakpoint
ALTER TABLE "issue_transitions" ADD CONSTRAINT "issue_transitions_webhook_event_id_webhook_events_id_fk" FOREIGN KEY ("webhook_event_id") REFERENCES "public"."webhook_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_transitions" ADD CONSTRAINT "issue_transitions_once_per_event" UNIQUE("issue_id","webhook_event_id","to_status");