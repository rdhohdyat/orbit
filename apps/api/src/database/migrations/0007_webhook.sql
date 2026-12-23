CREATE TYPE "public"."development_link_type" AS ENUM('branch', 'commit', 'pull_request');--> statement-breakpoint
CREATE TYPE "public"."github_pull_request_state" AS ENUM('draft', 'open', 'closed', 'merged');--> statement-breakpoint
CREATE TYPE "public"."webhook_event_status" AS ENUM('received', 'processed', 'ignored', 'needs_review', 'failed');--> statement-breakpoint
CREATE TABLE "github_pull_requests" (
	"connection_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"state" "github_pull_request_state" NOT NULL,
	"head_branch" text NOT NULL,
	"head_sha" text NOT NULL,
	"merge_commit_sha" text,
	"reviewers" text[] NOT NULL,
	"merged_at" timestamp with time zone,
	"github_updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "github_pull_requests_connection_id_number_pk" PRIMARY KEY("connection_id","number")
);
--> statement-breakpoint
CREATE TABLE "issue_development_links" (
	"issue_id" uuid NOT NULL,
	"connection_id" uuid NOT NULL,
	"type" "development_link_type" NOT NULL,
	"external_key" text NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "issue_development_links_pk" PRIMARY KEY("issue_id","connection_id","type","external_key")
);
--> statement-breakpoint
CREATE TABLE "webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"delivery_id" text NOT NULL,
	"event" text NOT NULL,
	"action" text,
	"installation_id" bigint,
	"repository_id" bigint,
	"connection_id" uuid,
	"payload" jsonb,
	"review_items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "webhook_event_status" DEFAULT 'received' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	CONSTRAINT "webhook_events_delivery_id_unique" UNIQUE("delivery_id")
);
--> statement-breakpoint
ALTER TABLE "github_pull_requests" ADD CONSTRAINT "github_pull_requests_connection_id_repository_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."repository_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_development_links" ADD CONSTRAINT "issue_development_links_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_development_links" ADD CONSTRAINT "issue_development_links_connection_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."repository_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_events" ADD CONSTRAINT "webhook_events_connection_id_repository_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."repository_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "webhook_events_connection_idx" ON "webhook_events" USING btree ("connection_id","status","received_at");