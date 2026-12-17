import { describe, expect, it } from "vitest";
import {
  canEditDocument,
  resolveDocumentAccess,
} from "../../../src/policies/document.policy.js";

const document = { ownerId: "alice" };

describe("resolveDocumentAccess", () => {
  it("grants owner access to the document owner", () => {
    expect(resolveDocumentAccess(document, "alice", null)).toBe("owner");
  });

  it("grants editor access to a shared user", () => {
    expect(resolveDocumentAccess(document, "bob", "editor")).toBe("editor");
  });

  it("grants read-only viewer access", () => {
    const access = resolveDocumentAccess(document, "bob", "viewer");
    expect(access).toBe("viewer");
    expect(canEditDocument(access!)).toBe(false);
  });

  it("denies an unshared user", () => {
    expect(resolveDocumentAccess(document, "carol", null)).toBeNull();
  });

  it("allows owners and editors to edit", () => {
    expect(canEditDocument("owner")).toBe(true);
    expect(canEditDocument("editor")).toBe(true);
  });
});
