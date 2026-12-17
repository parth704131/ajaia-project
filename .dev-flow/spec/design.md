# Design: Real-time Collaborative Document Editing

## System shape

The backend's existing Node entry point will start Express on port `3002` and the
Hocuspocus built-in server on port `3003` in the same Node process. They share services
and the active-session coordinator while retaining their supported server lifecycles.

```text
EditorPage
  -> collaboration session hook
       -> Y.Doc
       -> IndexeddbPersistence
       -> HocuspocusProvider -> /collaboration
  -> DocumentEditor
       -> Tiptap Collaboration
       -> Tiptap CollaborationCaret

HTTP server
  -> Express routes -> controllers -> services -> repositories -> PostgreSQL
  -> Hocuspocus adapter -> collaboration service -> policy/repository -> PostgreSQL
                                              -> session coordinator
```

## Room and identity contract

- Room names must match `document:<uuid>` exactly.
- The browser first obtains document metadata through the authorized HTTP endpoint.
- Sharing remains user-based: a document URL never grants access by itself. A selected
  demo user must already have owner, editor, or viewer access to use that URL.
- For this demo, the provider sends the selected user UUID as connection token. The
  Hocuspocus authentication hook parses it with Zod, resolves the user, resolves room
  access through the document service/policy, and stores `{ userId, access }` in the
  connection context.
- This is explicitly demo authentication equivalent to the existing `x-user-id`
  header. Production authentication is out of scope.
- Awareness contains only `{ id, name, color }`. Color is deterministically derived
  from user ID using a fixed accessible palette.

## Authorization and roles

`DocumentAccess` becomes `owner | editor | viewer`. The document-share database check
allows `editor` and `viewer`. Sharing input includes a role, defaulting to `editor` for
backward compatibility.

- Owner: content read/write; title/delete/share management.
- Editor: content read/write only.
- Viewer: content and awareness read; awareness write; document update denied.

Client `editable: false` improves viewer UX but is not the security boundary. The
server inspects authenticated access for every incoming document update. Because Yjs
wire messages multiplex sync and awareness, the adapter must reject a viewer's sync
update while still permitting sync requests and awareness. If the selected Hocuspocus
version cannot safely distinguish these messages in supported hooks, viewer sockets
will use a server-supported read-only connection mechanism; implementation must not
ship a client-only restriction.

The in-memory collaboration session coordinator indexes active sockets by document and
user. Share revocation disconnects that user's sessions for the document. Document
deletion disconnects the whole room. Authorization is checked again on reconnect.

## Data model and migration

Add `collaboration_documents` in its own Drizzle model:

```text
document_id uuid primary key references documents(id) on delete cascade
yjs_state bytea not null
revision integer not null default 1 check revision > 0
updated_by uuid references users(id) on delete restrict
created_at timestamptz not null default now()
updated_at timestamptz not null default now()
```

A new migration creates this table and updates the existing share-role check. The
committed initial migration is immutable.

The repository exposes focused operations only: find state, initialize state
atomically, and update snapshot/revision. Drizzle queries do not appear in the
Hocuspocus adapter or service.

## Legacy content initialization

On first room load:

1. Start a database transaction and lock the document row.
2. Load any existing collaboration row; return it when present.
3. Resolve and authorize the document before exposing content.
4. Create a Y.Doc and convert the existing Tiptap JSON into the named fragment used by
   Tiptap Collaboration.
5. Encode a complete state update and insert the collaboration row.
6. Commit before returning the Yjs state to Hocuspocus.

The transaction makes simultaneous first joins converge on one canonical state.
Invalid legacy content fails visibly and is not replaced with an empty document.

The existing JSON column remains for compatibility with document creation/import and
as the initialization source. After initialization it is legacy-only, not an active
content authority. The HTTP content-save service returns a conflict/actionable error
when collaborative state exists. New/imported documents may continue to start with
JSON and initialize when first opened.

## Persistence and durability

The server persists a complete compact Yjs snapshot after document changes. Saves for
one room are serialized and coalesced so only one PostgreSQL write is active per room.
Each committed snapshot increments `revision` and records the authenticated updating
user when available.

Hocuspocus's document lifecycle store hook is the durability boundary. A save is not
reported as durable until the repository transaction resolves. On failure:

- retain the in-memory document and mark room persistence unhealthy;
- log an actionable error with document ID but no content/token;
- retry with bounded backoff while the room remains active;
- expose persistence health through a small authenticated HTTP status endpoint or
  supported Hocuspocus stateless message so clients can distinguish synchronized from
  durably saved;
- never send/display `Saved` for the failed revision.

The implementation will prefer the supported Hocuspocus stateless-message API if it
can target the room reliably; otherwise the client will poll the authenticated status
endpoint after local changes. The exact mechanism is selected against the installed
official API without weakening the durability contract.

## Frontend collaboration lifecycle

`useDocumentCollaboration` owns the entire session:

1. Create one Y.Doc for `{documentId, userId}`.
2. Create IndexedDB persistence with a key namespaced by document and user.
3. Create the Hocuspocus provider and set local awareness identity.
4. Derive connection, sync, persistence, IndexedDB, and active-user state from provider
   events using stable callbacks.
5. Return the Y.Doc, provider/awareness, editor access, status, and recovery actions.
6. On cleanup, unsubscribe every listener, destroy IndexedDB/provider/Y.Doc in a
   defined order, and prevent stale events from updating state.

The editor is created only after the collaboration session exists. `StarterKit`
history is disabled; Yjs Collaboration owns undo/redo. The toolbar keeps its existing
commands through the collaboration undo manager.

The editor does not set initial `content` in collaborative mode because Yjs provides
the document. Viewers receive `editable: false`. Remote caret rendering comes from the
Tiptap collaboration-caret extension.

## IndexedDB policy

- Key: `ajaia:<user-id>:document:<document-id>`.
- Cached content is local recovery state, not a server authorization grant.
- A definitive authorization rejection clears that user's named IndexedDB database
  before showing access denied. Transient network failures do not clear it.
- Switching demo users creates a separate database and fully destroys the previous
  session.
- Browser IndexedDB unavailability degrades to online-only collaboration and displays
  a non-blocking warning.

## HTTP and DTO changes

- Sharing create request accepts `{ userId, role }`, where role defaults to `editor`.
- Document access responses may return `viewer`.
- The existing content update route remains temporarily for unopened legacy documents
  but rejects writes once collaborative state is present.
- Add an authenticated collaboration persistence-status endpoint only if required by
  the chosen acknowledgement mechanism.

All request/token/room inputs use Zod. Controllers translate requests and responses;
services coordinate use cases; repositories own all Drizzle queries; policies own role
decisions.

## Deployment and configuration

- `server.ts` starts Express and the Hocuspocus built-in server in the same process.
- `COLLABORATION_PORT` defaults to `3003`.
- `VITE_COLLABORATION_URL` optionally overrides the browser WebSocket origin; local
  development derives `ws://localhost:3003`.
- Docker exposes ports 3002 and 3003; no Redis service is introduced.
- README documents persistent-host requirements and notes that the existing Vercel
  function cannot host the WebSocket server.

## Engineering invariants

### Resource lifecycle and cleanup

- One editor, Y.Doc, provider, and IndexedDB provider per document/user session.
- Every event registration has a paired removal.
- Revoked/deleted sockets are removed from coordinator indexes on close.
- Per-room persistence queues are removed after the room unloads and pending writes
  settle.

### Async coordination, cancellation, and races

- Legacy initialization is transactional and idempotent.
- Persistence is serialized per room and newer snapshots cannot be overwritten by an
  older completion.
- React cleanup prevents events from a prior document/user session updating current UI.
- Revocation and deletion complete their database action before disconnecting affected
  sessions; reconnect performs a fresh authorization query.

### Error and recovery UX

- Access denial, connection loss, IndexedDB degradation, synchronization, and durable
  save failure are distinct states.
- Recoverable failures provide reconnect/retry actions.
- Content is never silently reset after malformed persisted state or initialization
  failure.

### Performance

- Snapshot writes are debounced/coalesced and never run concurrently for one room.
- Awareness changes do not trigger PostgreSQL writes.
- Active-user rendering deduplicates identities while preserving session cursors.
- Full snapshot storage is accepted for this sample; update logs/compaction are a future
  scaling option.

### Security and privacy

- Every WebSocket join is authenticated and authorized server-side.
- Viewer mutation protection is server-side.
- Room names and identities are validated before database access.
- Logs exclude document content, Yjs binary state, and credentials.
- IndexedDB is separated by demo identity and cleared after definitive access denial.
- The mocked identity mechanism is documented as non-production.

## Alternatives considered

- Keep HTTP JSON autosave beside Yjs: rejected because it creates dual authorities and
  can overwrite concurrent updates.
- Append every Yjs update: rejected for this sample because compaction and replay add
  operational complexity; compact snapshots satisfy the requirements.
- Manually attach Hocuspocus to Express through `crossws`: supported, but the built-in
  server on port 3003 has a simpler lifecycle and retains all standard hooks.
- Redis adapter: rejected because multi-instance collaboration is explicitly out of
  scope.

## Primary risks

- Hocuspocus viewer enforcement depends on correctly distinguishing awareness/sync
  protocol traffic; this receives an integration test before UI completion.
- Tiptap JSON-to-Yjs initialization must use the official transformer/extension schema
  and preserve supported formatting.
- Durable-save acknowledgement is not identical to provider sync; UI state must be
  backed by a server commit signal.
- The existing serverless deployment path cannot host long-lived WebSockets and must
  not be presented as full-feature deployment.
