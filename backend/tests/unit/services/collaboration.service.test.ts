import { describe, expect, it } from "vitest";
import { AppError } from "../../../src/errors/app-error.js";
import { parseDocumentRoom } from "../../../src/services/collaboration/collaboration-document.service.js";

describe("parseDocumentRoom", () => {
  it("extracts a UUID from the canonical room name", () => {
    expect(
      parseDocumentRoom("document:d4e89e06-02c5-4028-8ea9-bfaa859ce7d0"),
    ).toBe("d4e89e06-02c5-4028-8ea9-bfaa859ce7d0");
  });

  it.each(["d4e89e06-02c5-4028-8ea9-bfaa859ce7d0", "document:not-a-uuid", "other:d4e89e06-02c5-4028-8ea9-bfaa859ce7d0"])(
    "rejects invalid room %s",
    (room) => {
      expect(() => parseDocumentRoom(room)).toThrow(AppError);
    },
  );
});
