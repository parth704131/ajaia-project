import type { DocumentAccess } from "../types/document.types.js";

export function resolveDocumentAccess(
  document: { ownerId: string },
  userId: string,
  sharedRole: "editor" | "viewer" | null,
): DocumentAccess | null {
  if (document.ownerId === userId) return "owner";
  return sharedRole;
}

export function canEditDocument(access: DocumentAccess) {
  return access === "owner" || access === "editor";
}
