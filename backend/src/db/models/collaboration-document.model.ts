import { sql } from "drizzle-orm";
import {
  check,
  customType,
  integer,
  pgTable,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { documents } from "./document.model.js";
import { users } from "./user.model.js";

const bytea = customType<{ data: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const collaborationDocuments = pgTable(
  "collaboration_documents",
  {
    documentId: uuid("document_id")
      .primaryKey()
      .references(() => documents.id, { onDelete: "cascade" }),
    yjsState: bytea("yjs_state").notNull(),
    revision: integer("revision").default(1).notNull(),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check("collaboration_documents_revision_positive", sql`${table.revision} > 0`),
  ],
);

export type CollaborationDocument = typeof collaborationDocuments.$inferSelect;
export type NewCollaborationDocument = typeof collaborationDocuments.$inferInsert;
