import { getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { prosemirrorJSONToYDoc } from "@tiptap/y-tiptap";
import * as Y from "yjs";
import { badRequest, forbidden } from "../../errors/app-error.js";
import { canEditDocument } from "../../policies/document.policy.js";
import * as collaborationRepository from "../../repositories/collaboration/collaboration-document.repository.js";
import { getDocument } from "../document.service.js";

const roomPattern =
  /^document:([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

export function parseDocumentRoom(roomName: string) {
  const match = roomPattern.exec(roomName);
  if (!match) throw badRequest("Invalid collaboration room");
  return match[1];
}

export async function authorizeCollaboration(
  roomName: string,
  userId: string,
) {
  const documentId = parseDocumentRoom(roomName);
  const { access } = await getDocument(documentId, userId);
  return { documentId, userId, access, canEdit: canEditDocument(access) };
}

export async function loadCollaborationDocument(
  documentId: string,
  userId: string,
) {
  const authorized = await getDocument(documentId, userId);
  const existing =
    await collaborationRepository.findCollaborationState(documentId);
  if (existing) return new Uint8Array(existing.yjsState);

  const schema = getSchema([StarterKit]);
  const ydoc = prosemirrorJSONToYDoc(
    schema,
    authorized.document.content,
    "default",
  );
  const initialized =
    await collaborationRepository.initializeCollaborationState(
      documentId,
      Buffer.from(Y.encodeStateAsUpdate(ydoc)),
      userId,
    );
  if (!initialized) throw new Error("Collaboration state initialization failed");
  return new Uint8Array(initialized.yjsState);
}

export async function storeCollaborationDocument(
  documentId: string,
  document: Y.Doc,
  updatedBy: string | null,
) {
  const stored = await collaborationRepository.storeCollaborationState(
    documentId,
    Buffer.from(Y.encodeStateAsUpdate(document)),
    updatedBy,
  );
  if (!stored) throw forbidden("Collaborative document is not initialized");
  return stored;
}
