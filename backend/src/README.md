# Backend source structure

The backend uses a layer-first MVC structure. Each folder has one responsibility, and
dependencies flow toward PostgreSQL rather than across transport boundaries.

```text
src/
├── server.ts                         # Process startup and graceful shutdown
├── app.ts                            # Express composition
├── infrastructure/
│   └── collaboration/
│       └── hocuspocus.server.ts      # WebSocket adapter and Hocuspocus hooks
├── routes/                           # HTTP paths and middleware only
├── controllers/                      # HTTP request/response translation
├── validators/                       # Zod boundary parsing
├── services/
│   ├── collaboration/
│   │   ├── collaboration-document.service.ts
│   │   └── collaboration-session.service.ts
│   └── *.service.ts                  # Application use cases
├── policies/                         # Authorization decisions
├── repositories/
│   ├── collaboration/
│   │   └── collaboration-document.repository.ts
│   └── *.repository.ts               # Drizzle queries only
├── db/
│   ├── models/                       # One Drizzle table per model file
│   ├── client.ts
│   ├── content.ts
│   └── seed.ts
├── middleware/                       # Express middleware
├── errors/                           # Typed application errors
├── parsers/                          # Import/content parsers
└── types/                            # Shared backend types
```

## Dependency direction

```text
HTTP route -> controller -> service -> repository -> database
                              |
                              -> policy

Hocuspocus adapter -> collaboration service -> repository -> database
                                           -> policy
```

The Hocuspocus adapter owns WebSocket lifecycle concerns but contains no Drizzle
queries. Collaboration services own authorization and persistence coordination.
Repositories contain database operations only.
