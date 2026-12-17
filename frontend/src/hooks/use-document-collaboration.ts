import { HocuspocusProvider } from "@hocuspocus/provider";
import { useEffect, useState } from "react";
import { IndexeddbPersistence } from "y-indexeddb";
import * as Y from "yjs";

export type CollaborationStatus =
  | "connecting"
  | "synchronizing"
  | "saving"
  | "synced"
  | "saved"
  | "save-error"
  | "offline"
  | "denied";

export type ActiveCollaborator = { id: string; name: string; color: string };

const colors = ["#2563eb", "#dc2626", "#7c3aed", "#059669", "#d97706"];

export function collaboratorColor(userId: string) {
  let hash = 0;
  for (const character of userId) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return colors[hash % colors.length];
}

export function useDocumentCollaboration({
  documentId,
  userId,
  userName,
  canEdit,
}: {
  documentId: string;
  userId: string;
  userName: string;
  canEdit: boolean;
}) {
  const sessionIdentity = `${documentId}:${userId}:${canEdit ? "write" : "read"}`;
  const [session, setSession] = useState<{
    identity: string;
    document: Y.Doc;
    persistence: IndexeddbPersistence | null;
    provider: HocuspocusProvider;
  } | null>(null);
  const [status, setStatus] = useState<CollaborationStatus>("connecting");
  const [activeUsers, setActiveUsers] = useState<ActiveCollaborator[]>([]);

  useEffect(() => {
    const document = new Y.Doc();
    const persistence = canEdit
      ? new IndexeddbPersistence(`ajaia:${userId}:document:${documentId}`, document)
      : null;
    const provider = new HocuspocusProvider({
      url: import.meta.env.VITE_COLLABORATION_URL ?? "ws://localhost:3003",
      name: `document:${documentId}`,
      document,
      token: userId,
    });
    const nextSession = { identity: sessionIdentity, document, persistence, provider };
    setSession(nextSession);
    setStatus("connecting");
    setActiveUsers([]);
    let active = true;
    const user = { id: userId, name: userName, color: collaboratorColor(userId) };
    provider.setAwarenessField("user", user);

    const updateUsers = () => {
      if (!active) return;
      const unique = new Map<string, ActiveCollaborator>();
      for (const state of provider.awareness?.getStates().values() ?? []) {
        const candidate = state.user as ActiveCollaborator | undefined;
        if (candidate?.id && candidate.name && candidate.color) unique.set(candidate.id, candidate);
      }
      setActiveUsers([...unique.values()]);
    };
    const handleStatus = ({ status: next }: { status: string }) => {
      if (!active) return;
      setStatus(next === "connected" ? "synchronizing" : next === "connecting" ? "connecting" : "offline");
    };
    const handleSynced = () => active && setStatus("synced");
    const handleDenied = () => {
      if (!active) return;
      setStatus("denied");
      void persistence?.clearData();
    };
    const handleStateless = ({ payload }: { payload: string }) => {
      if (!active) return;
      try {
        const message = JSON.parse(payload) as { type?: string; status?: string };
        if (message.type !== "persistence") return;
        if (message.status === "saving") setStatus("saving");
        if (message.status === "saved") setStatus("saved");
        if (message.status === "save-error") setStatus("save-error");
      } catch {
        // Ignore stateless messages owned by other optional server features.
      }
    };

    provider.on("status", handleStatus);
    provider.on("synced", handleSynced);
    provider.on("authenticationFailed", handleDenied);
    provider.on("stateless", handleStateless);
    provider.awareness?.on("change", updateUsers);
    updateUsers();

    return () => {
      active = false;
      provider.off("status", handleStatus);
      provider.off("synced", handleSynced);
      provider.off("authenticationFailed", handleDenied);
      provider.off("stateless", handleStateless);
      provider.awareness?.off("change", updateUsers);
      provider.destroy();
      void persistence?.destroy();
      document.destroy();
    };
  }, [canEdit, documentId, sessionIdentity, userId, userName]);

  return {
    session: session?.identity === sessionIdentity ? session : null,
    status,
    activeUsers,
  };
}
