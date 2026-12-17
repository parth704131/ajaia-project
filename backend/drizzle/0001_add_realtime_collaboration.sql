CREATE TABLE "collaboration_documents" (
	"document_id" uuid PRIMARY KEY NOT NULL,
	"yjs_state" "bytea" NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "collaboration_documents_revision_positive" CHECK ("collaboration_documents"."revision" > 0)
);
--> statement-breakpoint
ALTER TABLE "document_shares" DROP CONSTRAINT "document_shares_role_valid";--> statement-breakpoint
ALTER TABLE "collaboration_documents" ADD CONSTRAINT "collaboration_documents_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collaboration_documents" ADD CONSTRAINT "collaboration_documents_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_shares" ADD CONSTRAINT "document_shares_role_valid" CHECK ("document_shares"."role" IN ('editor', 'viewer'));