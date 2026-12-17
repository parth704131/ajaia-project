import { Server } from "@hocuspocus/server";
import { z } from "zod";
import {
  authorizeCollaboration,
  loadCollaborationDocument,
  parseDocumentRoom,
  storeCollaborationDocument,
} from "../../services/collaboration/collaboration-document.service.js";
import {
  registerCollaborationSession,
  unregisterCollaborationSession,
} from "../../services/collaboration/collaboration-session.service.js";
import type { DocumentAccess } from "../../types/document.types.js";

type CollaborationContext = {
  documentId: string;
  userId: string;
  access: DocumentAccess;
};

type StatelessConnection = { sendStateless(payload: string): void };

const userIdSchema = z.uuid();
const roomGenerations = new Map<string, number>();

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function broadcastPersistenceState(
  document: { connections: Map<StatelessConnection, unknown> },
  payload: Record<string, unknown>,
) {
  const message = JSON.stringify(payload);
  for (const connection of document.connections.keys()) {
    connection.sendStateless(message);
  }
}

export function createCollaborationServer() {
  return new Server<CollaborationContext>({
    port: Number(process.env.COLLABORATION_PORT ?? 3003),
    debounce: 1_000,
    maxDebounce: 5_000,
    quiet: true,
    async onAuthenticate({ documentName, token, connectionConfig }) {
      const userId = userIdSchema.parse(token);
      const authorization = await authorizeCollaboration(documentName, userId);
      connectionConfig.readOnly = !authorization.canEdit;
      return {
        documentId: authorization.documentId,
        userId,
        access: authorization.access,
      };
    },
    async onLoadDocument({ documentName, context }) {
      return loadCollaborationDocument(
        parseDocumentRoom(documentName),
        context.userId,
      );
    },
    async connected({ context, socketId, connection }) {
      registerCollaborationSession(
        context.documentId,
        context.userId,
        socketId,
        () => connection.close(),
      );
    },
    async onDisconnect({ context, socketId }) {
      unregisterCollaborationSession(
        context.documentId,
        context.userId,
        socketId,
      );
    },
    async onChange({ documentName, document }) {
      roomGenerations.set(
        documentName,
        (roomGenerations.get(documentName) ?? 0) + 1,
      );
      broadcastPersistenceState(document, {
        type: "persistence",
        status: "saving",
      });
    },
    async onStoreDocument({ documentName, document, lastContext }) {
      const documentId = parseDocumentRoom(documentName);
      let lastError: unknown;
      let attempt = 0;

      while (document.connections.size > 0 || attempt < 3) {
        if (attempt > 0) {
          await wait(Math.min(250 * 2 ** (attempt - 1), 5_000));
        }
        const attemptedGeneration = roomGenerations.get(documentName) ?? 0;

        try {
          const stored = await storeCollaborationDocument(
            documentId,
            document,
            lastContext?.userId ?? null,
          );
          if (
            (roomGenerations.get(documentName) ?? 0) === attemptedGeneration
          ) {
            broadcastPersistenceState(document, {
              type: "persistence",
              status: "saved",
              revision: stored.revision,
            });
          }
          return;
        } catch (error: unknown) {
          lastError = error;
          attempt += 1;
        }
      }

      broadcastPersistenceState(document, {
        type: "persistence",
        status: "save-error",
      });
      throw lastError;
    },
    async afterUnloadDocument({ documentName }) {
      roomGenerations.delete(documentName);
    },
  });
}
