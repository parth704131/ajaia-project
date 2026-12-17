# Story Analysis: Real-time Collaborative Editing

## Problem and intended outcome

The application currently saves complete Tiptap JSON documents over HTTP with an
optimistic integer version. Concurrent saves conflict and require a reload. Upgrade
document content editing so authorized users share a Yjs document through a
single-instance Hocuspocus WebSocket server, converge after concurrent or offline
edits, see ephemeral presence, and restore committed state from PostgreSQL.

Yjs becomes the sole authority for collaborative document content. The existing
HTTP API remains responsible for document metadata, sharing, title changes, and
deletion. The legacy whole-document autosave path must not write content after a
document enters collaborative mode.

## Users and primary flows

### Owner

- Opens an owned document and joins `document:<document-id>`.
- Edits concurrently, sees collaborators and connection/durability state.
- Manages sharing through the existing HTTP flow.
- Can revoke an active editor or viewer and have the existing socket removed.

### Editor

- Opens a shared document after HTTP metadata authorization.
- Connects to the same room, edits, reconnects, and synchronizes queued changes.
- Cannot rename, delete, or manage sharing.

### Viewer

- Opens a shared document and receives collaborative content and presence.
- Uses a read-only editor and cannot submit Yjs document mutations.
- May publish awareness while connected.

### Unauthorized or revoked user

- Cannot join the WebSocket room.
- Is disconnected from an existing room when access is revoked or the document is
  deleted, and cannot reconnect without restored access.

## Acceptance criteria

1. Two authorized editors in the same document room see each other's changes without
   refreshing and eventually hold equivalent Yjs state.
2. Concurrent independent inserts are retained and converge without HTTP version
   conflicts or last-write-wins replacement.
3. Presence shows active collaborators, stable colors, remote cursors, and selections;
   stale awareness disappears after disconnect.
4. Connection UI distinguishes connecting, connected/synchronizing, saved, offline or
   reconnecting, and persistence failure without falsely claiming durability.
5. A committed Yjs snapshot survives browser refresh and collaboration-server restart.
6. IndexedDB restores local pending edits after refresh and synchronizes them after
   reconnecting.
7. Existing Tiptap JSON is imported into a Yjs document exactly once when no
   collaborative state exists, including under simultaneous first connections.
8. Owners and editors may mutate content. Viewers receive updates but document
   mutations are rejected by the server, independent of client read-only controls.
9. Unshared users are rejected during connection authentication. Revoked users lose
   existing access within the running single server process and fail reconnection.
10. Navigating away or switching document/user destroys the editor, providers,
    listeners, and Y.Doc without stale callbacks updating the new page.
11. Title and sharing HTTP behavior continues to work, while the legacy content-save
    endpoint cannot overwrite collaborative content.
12. Type-check, automated backend tests, production build, and a two-browser
    collaboration flow pass.

## Edge cases and failure behavior

- Two clients initialize an old JSON document simultaneously: persistence must use a
  transaction/row lock or atomic insert so both load the same canonical state.
- PostgreSQL persistence fails after an update is shared: keep the session alive when
  safe, report an unsaved/error state, retry serially, and never display `Saved` for
  the failed revision.
- A socket presents a malformed room name, document ID, or identity: reject it without
  querying arbitrary rooms or leaking document existence.
- Viewer client attempts to forge an update: close/reject the mutation server-side.
- User is revoked while offline: clear or quarantine that user's local IndexedDB copy
  after the server denies reconnection; do not upload cached mutations.
- Document is deleted while users are connected: disconnect the room and reject future
  loads.
- Multiple tabs for one user: cursors remain session-specific; the active-user list is
  deduplicated by user ID.
- Empty or malformed persisted binary state: fail with an actionable server error; do
  not silently replace durable content.
- Browser lacks IndexedDB: online collaboration still works and the UI exposes reduced
  offline durability rather than failing the editor.

## Affected areas and integration points

### Backend

- Add a dedicated Drizzle model and new immutable migration for collaborative binary
  state (`bytea`, document foreign key, revision/timestamps).
- Add a collaboration repository for Drizzle reads/writes only.
- Add collaboration services for authorization, atomic legacy initialization,
  serialized persistence, and active-session revocation coordination.
- Extend document-share role constraints and transport types to support `viewer`.
- Add a persistent Hocuspocus server entry point integrated with the existing Node
  process or started alongside it; Vercel request functions are not the WebSocket
  runtime.
- Connect share revocation and deletion use cases to the single-process session
  coordinator without putting WebSocket behavior in repositories/controllers.
- Retire or reject legacy content writes after collaborative state exists.

### Frontend

- Add one collaboration hook that owns Y.Doc, Hocuspocus provider, IndexedDB provider,
  awareness listeners, status state, and teardown.
- Register Tiptap Collaboration and collaboration-caret extensions in the single
  extension registry; disable StarterKit history when Yjs history is active.
- Replace JSON autosave/conflict UI with synchronization and durability status.
- Add active-user presentation and read-only viewer behavior.
- Add a configurable WebSocket URL and stable user-color derivation.

### Development and deployment

- Extend the root Docker setup for the persistent WebSocket endpoint and expose its
  URL to Vite.
- Document that production collaboration requires a persistent Node/WebSocket host;
  Redis and multi-instance fan-out remain out of scope.

## Assumptions

- The sample continues to use the existing `x-user-id` demo identity model. The
  WebSocket handshake carries a short-lived server-issued collaboration token or an
  equivalent validated demo credential; it is not represented as production auth.
- Viewer is included because the story explicitly defines viewer behavior, even though
  the existing database currently supports only editor shares.
- Content is stored as a compact complete Yjs snapshot per document. An append-only
  update log and snapshot compaction are unnecessary for this single-instance sample.
- Titles remain owner-only HTTP metadata and are not placed in the Yjs document.
- Immediate revocation coordination is guaranteed only inside one collaboration
  process. Distributed revocation is out of scope.
- Presence is ephemeral and never stored in PostgreSQL or IndexedDB as durable domain
  state.

## Explicit non-goals

- Redis, multi-instance Hocuspocus, horizontal scaling, or distributed locking.
- Comments, suggestions, audit history, named versions, or rollback.
- Collaborative title/sharing edits.
- Enterprise authentication or production session management.
- Advanced offline-first conflict UX beyond Yjs/IndexedDB synchronization.
- Rebuilding existing CRUD, import, sharing, or document-list functionality.

## Ambiguities

### Blocking

None. The story explicitly calls for viewer behavior, durable PostgreSQL state,
IndexedDB recovery, and active-session revocation. The bounded single-instance choices
above satisfy those requirements without expanding into distributed infrastructure.

### Non-blocking decisions captured for specification

- Exact collaboration token shape and lifetime.
- Whether HTTP and Hocuspocus share one port or run as two processes/ports.
- Exact persistence acknowledgement transport used to drive the client `Saved` state.
- IndexedDB deletion timing after access denial, balanced against transient failures.
- Whether the old JSON content column remains as a compatibility snapshot or becomes
  legacy-only after Yjs initialization.

## Verification strategy

- Unit-test document policies for owner/editor/viewer mutation rules.
- Integration-test collaboration-state initialization and snapshot persistence against
  PostgreSQL where the repository test environment permits it.
- Test HTTP sharing contracts for viewer grants and revocation.
- Start a real Hocuspocus server in tests and connect two Yjs providers to verify
  synchronization, convergence, unauthorized rejection, viewer write rejection,
  reconnection, and revocation.
- Test client collaboration lifecycle/status logic with the frontend's available test
  tooling; add only the minimum test framework needed if none exists and approved.
- Run type-check, backend tests, production build, Docker Compose validation, and a
  two-browser manual flow covering cursors, concurrent edits, refresh, offline recovery,
  and revocation.
