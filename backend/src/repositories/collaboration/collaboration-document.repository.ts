import { eq, sql } from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import { collaborationDocuments } from "../../db/models/collaboration-document.model.js";
import { documents } from "../../db/models/document.model.js";

export async function findCollaborationState(documentId: string) {
  const [row] = await getDatabase()
    .select()
    .from(collaborationDocuments)
    .where(eq(collaborationDocuments.documentId, documentId))
    .limit(1);
  return row ?? null;
}

export async function initializeCollaborationState(
  documentId: string,
  state: Buffer,
  updatedBy: string,
) {
  await getDatabase()
    .insert(collaborationDocuments)
    .values({ documentId, yjsState: state, updatedBy })
    .onConflictDoNothing({ target: collaborationDocuments.documentId });
  return findCollaborationState(documentId);
}

export async function storeCollaborationState(
  documentId: string,
  state: Buffer,
  updatedBy: string | null,
) {
  return getDatabase().transaction(async (transaction) => {
    const now = new Date();
    const [row] = await transaction
      .update(collaborationDocuments)
      .set({
        yjsState: state,
        updatedBy,
        revision: sql`${collaborationDocuments.revision} + 1`,
        updatedAt: now,
      })
      .where(eq(collaborationDocuments.documentId, documentId))
      .returning({ revision: collaborationDocuments.revision });

    if (row && updatedBy) {
      await transaction
        .update(documents)
        .set({ updatedBy, updatedAt: now })
        .where(eq(documents.id, documentId));
    }
    return row ?? null;
  });
}
