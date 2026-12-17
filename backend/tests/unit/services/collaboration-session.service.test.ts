import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  closeDocumentRoom,
  closeUserDocumentSessions,
  registerCollaborationSession,
  unregisterCollaborationSession,
} from "../../../src/services/collaboration/collaboration-session.service.js";

describe("collaboration session coordination", () => {
  const documentId = "document-1";
  const aliceClose = vi.fn();
  const bobClose = vi.fn();

  beforeEach(() => {
    aliceClose.mockReset();
    bobClose.mockReset();
    registerCollaborationSession(documentId, "alice", "a1", aliceClose);
    registerCollaborationSession(documentId, "bob", "b1", bobClose);
  });

  it("disconnects only the revoked user", () => {
    closeUserDocumentSessions(documentId, "bob");
    expect(bobClose).toHaveBeenCalledOnce();
    expect(aliceClose).not.toHaveBeenCalled();
  });

  it("disconnects every session when the document is deleted", () => {
    closeDocumentRoom(documentId);
    expect(aliceClose).toHaveBeenCalledOnce();
    expect(bobClose).toHaveBeenCalledOnce();
  });

  it("removes disconnected sockets", () => {
    unregisterCollaborationSession(documentId, "bob", "b1");
    closeUserDocumentSessions(documentId, "bob");
    expect(bobClose).not.toHaveBeenCalled();
  });
});
