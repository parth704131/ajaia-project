# Tasks: Real-time Collaborative Document Editing

## 1. Dependencies and configuration

- [ ] Select mutually compatible official Yjs, Hocuspocus, Tiptap collaboration,
  collaboration-caret, and IndexedDB packages.
- [ ] Add backend/frontend dependencies and environment types/defaults.
- [ ] Keep Redis absent and validate Docker Compose.

## 2. Roles and authorization foundation

- [ ] Extend shared types and policies with `viewer` and explicit `canEdit` decisions.
- [ ] Accept/validate a share role and preserve editor as the default.
- [ ] Update sharing UI/API DTOs to create editor or viewer shares.
- [ ] Add policy, service, and HTTP contract tests for viewer and existing roles.

## 3. Collaboration persistence

- [ ] Add the dedicated `collaboration-document.model.ts` and export inferred types.
- [ ] Generate a new migration; review SQL for bytea, constraints, indexes, FKs, and
  share-role constraint replacement without modifying migration 0000.
- [ ] Add repository operations for find, transactional initialize, snapshot update,
  revision, and persistence status.
- [ ] Add service logic for authorized load, atomic JSON-to-Yjs initialization,
  serialized/coalesced durable saves, and legacy HTTP-write rejection.
- [ ] Test initialization idempotency, snapshot persistence, corruption failure, and
  legacy-save protection.

## 4. Hocuspocus server

- [ ] Attach Hocuspocus to the persistent backend HTTP server.
- [ ] Validate room names and demo identity; authorize through services/policies.
- [ ] Load and store Yjs state through the collaboration service only.
- [ ] Enforce owner/editor writes and viewer read-only access server-side.
- [ ] Implement the active-session coordinator with disconnect cleanup.
- [ ] Connect share revocation and document deletion to session disconnection.
- [ ] Implement durable-save acknowledgement/error reporting.
- [ ] Add real-provider integration tests for join rejection, two-client sync,
  convergence, viewer mutation rejection, persistence, restart, and revocation.

## 5. Frontend collaboration session

- [ ] Add stable collaborator color/identity helpers.
- [ ] Implement `useDocumentCollaboration` with Y.Doc, Hocuspocus provider, IndexedDB,
  awareness, status mapping, denial cleanup, and complete teardown.
- [ ] Replace content autosave/conflict behavior in `EditorPage` with collaboration
  lifecycle and durability status.
- [ ] Convert `DocumentEditor` to the shared Y.Doc and awareness extensions; disable
  StarterKit history and support viewer read-only mode.
- [ ] Add active-user UI, remote cursor styling, connection states, retry, and IndexedDB
  degradation warning.
- [ ] Ensure document/user switching destroys the previous session before creating the
  next one.
- [ ] Add focused tests for identity colors, active-user deduplication, status mapping,
  and lifecycle cleanup using the project's approved frontend test tooling.

## 6. Offline and recovery behavior

- [ ] Verify local changes remain editable while disconnected and merge after reconnect.
- [ ] Verify refresh restores IndexedDB state before/while the network reconnects.
- [ ] Clear only the denied user's document cache after definitive authorization loss.
- [ ] Verify transient failures retain local cache and expose recovery actions.

## 7. Documentation and deployment

- [ ] Update `.env.example`, Docker configuration, and README with collaboration URL,
  persistent runtime, durability semantics, and demo-auth limitations.
- [ ] Remove or qualify claims that Vercel serverless alone supports the full feature.
- [ ] Update architecture documentation with WebSocket/service/repository boundaries.

## 8. Verification and review

- [ ] Run targeted policy/service/repository/WebSocket tests.
- [ ] Run `npm run typecheck`, `npm test`, and `npm run build`.
- [ ] Run `docker compose config --quiet` and a backend restart persistence check.
- [ ] Independently review the complete diff for authorization, races, cleanup,
  durability, migration safety, and missing tests; resolve all high findings.
- [ ] Test two browser sessions for simultaneous editing, cursor/presence, refresh,
  offline/reconnect merge, viewer denial, revocation, and deletion.
- [ ] Perform simplification review and test hardening.
