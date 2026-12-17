# Proposal: Real-time Collaborative Document Editing

## Motivation

Ajaia currently persists complete Tiptap JSON documents through debounced HTTP saves.
That model detects concurrent writes as version conflicts and forces a reload. The
feature will replace content autosave with a shared Yjs document synchronized through
Hocuspocus, while preserving the existing document CRUD and sharing experience.

## Scope

- Create one collaboration room per document using `document:<uuid>`.
- Synchronize Tiptap content between authorized owners and editors through Yjs.
- Add viewer shares with read-only content access enforced on both client and server.
- Show live collaborators, remote cursors/selections, and connection/save state.
- Persist a compact complete Yjs state in PostgreSQL.
- Initialize existing documents from their stored Tiptap JSON exactly once.
- Cache local Yjs updates in IndexedDB for refresh and reconnect recovery.
- Revalidate access when connecting and disconnect active sessions after revocation or
  deletion within the single collaboration process.
- Keep titles, document lists, import, deletion, and sharing on the existing HTTP API.
- Run Express on port 3002 and Hocuspocus on port 3003 from the same persistent backend
  Node process.
- Keep sharing user-based: the normal document URL reflects an existing role grant and
  is not itself a public edit/view capability link.

## Acceptance criteria

1. Two editors in one room exchange changes immediately and converge after concurrent
   edits.
2. Independent concurrent changes are retained without legacy HTTP conflicts.
3. Awareness displays active users, stable colors, cursors, and selections and removes
   disconnected users.
4. The UI exposes connecting, synchronizing, saved, reconnecting/offline, and error
   states without claiming database durability prematurely.
5. Collaborative content survives browser refresh and backend restart.
6. IndexedDB restores unsynchronized local edits and sends them after reconnection.
7. Legacy JSON initializes one canonical Yjs state even under simultaneous first joins.
8. Owner/editor writes are accepted, viewer writes are rejected server-side, and
   unauthorized connections are denied.
9. Share revocation and document deletion terminate affected live sessions in the
   single backend process.
10. Editor/provider/listener resources are destroyed on navigation, document change,
    and demo-user change.
11. Existing non-content behavior remains functional and collaborative content cannot
    be overwritten through the legacy save endpoint.
12. Type-check, tests, build, Docker validation, and two-client browser verification
    pass.

## Non-goals

- Redis, horizontal scaling, multi-instance room fan-out, or distributed revocation.
- Comments, suggestions, version history, audit logging, rollback, or named snapshots.
- Collaborative document titles or sharing changes.
- Production identity/session infrastructure.
- Replacing the existing document CRUD, import, or dashboard implementation.

## Delivery boundary

The sample guarantees collaboration and immediate revocation only while all clients
connect to one persistent backend process. Production serverless HTTP deployment may
remain for non-collaborative endpoints, but the WebSocket feature requires a persistent
Node host and PostgreSQL connection.
