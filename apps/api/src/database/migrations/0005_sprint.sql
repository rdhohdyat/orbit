CREATE TYPE "public"."sprint_scope" AS ENUM('initial', 'added');--> statement-breakpoint
CREATE TYPE "public"."sprint_status" AS ENUM('planned', 'active', 'closed');--> statement-breakpoint
ALTER TYPE "public"."issue_transition_source" ADD VALUE 'sprint_start';--> statement-breakpoint
ALTER TYPE "public"."issue_transition_source" ADD VALUE 'sprint_close';--> statement-breakpoint
CREATE TABLE "sprint_issues" (
	"sprint_id" uuid NOT NULL,
	"issue_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"scope" "sprint_scope" NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"released_at" timestamp with time zone,
	"final_status" "issue_status",
	"issue_code_snapshot" text,
	"issue_title_snapshot" text,
	CONSTRAINT "sprint_issues_sprint_id_issue_id_pk" PRIMARY KEY("sprint_id","issue_id")
);
--> statement-breakpoint
CREATE TABLE "sprints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"goal" text DEFAULT '' NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" "sprint_status" DEFAULT 'planned' NOT NULL,
	"started_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sprints_id_project" UNIQUE("id","project_id"),
	CONSTRAINT "sprints_dates_in_order" CHECK ("sprints"."end_date" >= "sprints"."start_date")
);
--> statement-breakpoint
ALTER TABLE "sprint_issues" ADD CONSTRAINT "sprint_issues_sprint_fk" FOREIGN KEY ("sprint_id","project_id") REFERENCES "public"."sprints"("id","project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_issues" ADD CONSTRAINT "sprint_issues_issue_fk" FOREIGN KEY ("issue_id","project_id") REFERENCES "public"."issues"("id","project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprints" ADD CONSTRAINT "sprints_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sprint_issues_one_open" ON "sprint_issues" USING btree ("issue_id") WHERE "sprint_issues"."released_at" is null;--> statement-breakpoint
CREATE INDEX "sprints_project_idx" ON "sprints" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sprints_one_active" ON "sprints" USING btree ("project_id") WHERE "sprints"."status" = 'active';