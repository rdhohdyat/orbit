CREATE TYPE "public"."qa_result" AS ENUM('passed', 'failed');--> statement-breakpoint
ALTER TYPE "public"."issue_transition_source" ADD VALUE 'qa';--> statement-breakpoint
CREATE TABLE "pull_request_checks" (
	"connection_id" uuid NOT NULL,
	"pull_request_number" integer NOT NULL,
	"check_run_id" bigint NOT NULL,
	"head_sha" text NOT NULL,
	"name" text NOT NULL,
	"status" text NOT NULL,
	"conclusion" text,
	"url" text,
	CONSTRAINT "pull_request_checks_pk" PRIMARY KEY("connection_id","pull_request_number","check_run_id")
);
--> statement-breakpoint
CREATE TABLE "qa_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"issue_id" uuid NOT NULL,
	"connection_id" uuid NOT NULL,
	"pull_request_number" integer NOT NULL,
	"tested_sha" text NOT NULL,
	"result" "qa_result" NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"actor_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qa_results_once_per_version" UNIQUE("issue_id","tested_sha")
);
--> statement-breakpoint
ALTER TABLE "sprint_issues" ADD COLUMN "final_awaiting_qa" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pull_request_checks" ADD CONSTRAINT "pull_request_checks_pull_request_fk" FOREIGN KEY ("connection_id","pull_request_number") REFERENCES "public"."github_pull_requests"("connection_id","number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_results" ADD CONSTRAINT "qa_results_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_results" ADD CONSTRAINT "qa_results_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_results" ADD CONSTRAINT "qa_results_pull_request_fk" FOREIGN KEY ("connection_id","pull_request_number") REFERENCES "public"."github_pull_requests"("connection_id","number") ON DELETE cascade ON UPDATE no action;