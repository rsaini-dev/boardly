# Boardly

A Jira-style project management and issue-tracking app, built from scratch to learn backend fundamentals in depth: authentication, authorization, concurrency, transactions, query optimization, event-driven design, and a full Angular frontend on top of it.

**Stack:** NestJS · PostgreSQL · TypeORM · Angular · Redis-free, Docker-first · Swagger

---

## Demo accounts (development only)

Created by `npm run seed`. These exist only in your local database.

| Email | Password | Role in the demo project |
|---|---|---|
| alice@boardly.dev | Password123! | Admin (owner) |
| bob@boardly.dev | Password123! | Member |
| carol@boardly.dev | Password123! | Viewer |

---

## Features

- [x] Register and login with bcrypt-hashed passwords and JWT access tokens
- [x] Global auth guard with a `@Public()` opt-out — secure by default
- [x] Projects with role-based members (admin, member, viewer)
- [x] Project-level access control via a dedicated guard plus `@Roles()`
- [x] Issues with generated keys (`BRD-12`), safe under concurrent creation
- [x] Status workflow as an explicit state machine (todo → in progress → in review → done), with unit-tested transition rules
- [x] Comments (author-only editing), labels (many-to-many), issue-label assignment
- [x] Filtering, full-text search, sorting and pagination on the issue list
- [x] Activity log driven by domain events (create, edit, status change, labels, comments)
- [x] Consistent error format via a global exception filter
- [x] Interactive API docs (Swagger) with bearer-auth support
- [x] Kanban board (Angular) with drag-and-drop and optimistic status updates
- [x] Issue detail page with inline editing, comments and an activity feed
- [x] Project, member and issue CRUD from the UI, with full form validation
- [x] Dockerized Postgres, with the API containerizable for production parity
- [ ] Refresh tokens with rotation (Week 4, in progress)
- [ ] Rate limiting, Helmet, structured logging (Week 4, in progress)
- [ ] CI pipeline and deployment (Week 4, in progress)

---

## Getting started

```bash
# 1. Start Postgres
docker compose up -d db

# 2. Run the backend
cd boardly-be
cp .env.example .env      # on Windows: copy .env.example .env
npm install
npm run migration:run
npm run seed
npm run start:dev

# 3. Run the frontend
cd ../boardly-ui
npm install
ng serve
```

- API: `http://localhost:3000/api`
- API docs (Swagger): `http://localhost:3000/api/docs`
- Frontend: `http://localhost:4200`

To also run the API itself in a container (production-parity check):

```bash
docker compose up -d --build
```

---

## Project structure

```
boardly/
├── boardly-be/        NestJS API
│   ├── src/
│   │   ├── common/     guards, decorators, filters, interceptors
│   │   ├── config/     environment validation (Joi)
│   │   ├── database/   data source, migrations, seed script
│   │   └── modules/    auth, users, projects, issues, comments, labels, activity
│   └── test/           e2e tests
├── boardly-ui/        Angular app
│   └── src/app/
│       ├── core/        auth service, interceptor, guards
│       ├── services/    typed API clients
│       └── features/    auth, projects, board, issue-detail
├── docs/
│   └── BOARDLY_ERD.png
└── docker-compose.yml
```

---

## API overview

| Method | Path | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Logged in |
| PATCH | `/api/auth/change-password` | Logged in |
| POST | `/api/projects` | Logged in |
| GET | `/api/projects` | Logged in (your projects only) |
| GET / PATCH / DELETE | `/api/projects/:id` | Member / Admin / Owner |
| GET / POST | `/api/projects/:id/members` | Member / Admin |
| PATCH / DELETE | `/api/projects/:id/members/:userId` | Admin, or self |
| GET / POST | `/api/projects/:id/issues` | Member / Admin+Member |
| GET / PATCH / DELETE | `/api/projects/:id/issues/:ref` | Member / Owner+Admin / Reporter+Admin |
| PATCH | `/api/projects/:id/issues/:ref/status` | Admin + Member |
| PUT | `/api/projects/:id/issues/:ref/labels` | Admin + Member |
| GET / POST / PATCH / DELETE | `/api/projects/:id/issues/:ref/comments[/:commentId]` | Member / Author+Admin |
| GET / POST / DELETE | `/api/projects/:id/labels[/:labelId]` | Member / Admin |
| GET | `/api/projects/:id/issues/:ref/activity` | Member |

`:ref` accepts either the issue number (`12`) or its full key (`BRD-12`).

Full interactive reference: `/api/docs` (Swagger), with request/response schemas generated from the DTOs.

---

## Scripts (backend)

| Command | What it does |
|---|---|
| `npm run start:dev` | Run with auto-reload |
| `npm run migration:generate -- src/database/migrations/<Name>` | Generate a migration from entity changes |
| `npm run migration:run` / `migration:revert` | Apply / undo migrations |
| `npm run seed` | Reset the database with sample data (development only, refuses to run in production) |
| `npm test` | Unit tests |
| `npm run test:e2e` | End-to-end tests against a dedicated `_test` database |

---

## Design decisions

**Why `project_members` instead of a role column on `users`?**
A role is a property of the relationship between a user and a project, not of the user alone — the same person can be an admin on one project and a viewer on another. Modeling it as its own join table also gives a natural place to hang membership metadata (`joined_at`) and a composite key that prevents duplicate memberships.

**Why migrations instead of `synchronize: true`?**
Migrations are versioned, reviewable in a pull request, and reproducible across every environment. `synchronize` can silently drop columns or data the moment an entity changes shape — fine for a five-minute prototype, not for anything meant to run in production.

**Why is the JWT guard global with an opt-out, rather than opt-in per route?**
Secure by default. A forgotten `@UseGuards()` on a new route is a real, common vulnerability; a forgotten `@Public()` on a route that should be open is a visible bug you'll catch in testing. The failure modes aren't symmetric, so the default should fail closed.

**Why 404 instead of 403 for a project you're not a member of?**
403 would confirm the project exists; 404 reveals nothing to someone who isn't supposed to know. Once a request has an authenticated member, any further permission failure (wrong role) correctly returns 403, since at that point there's nothing left to hide about the project's existence.

**Why pessimistic locking for issue-key generation, but optimistic (compare-and-set) for status changes?**
Issue creation needs a strictly incrementing, gap-free counter per project — pessimistic locking (`SELECT ... FOR UPDATE`) makes concurrent creators queue safely, which is correct because conflicts there are expected and the critical section is tiny. Status changes are rarer to collide and don't need serialization; a compare-and-set (`UPDATE ... WHERE status = <value just read>`) lets concurrent requests proceed and only the loser gets a `409`, which is cheaper and gives the client a clear, actionable signal.

**Why does the activity log use events instead of direct calls from each service?**
Coupling `IssuesService` directly to `ActivityService` would work until a second module (say, notifications) also needed to react to the same changes — at that point you either duplicate the calls or build a web of cross-module dependencies. An event emitter lets any number of listeners react to "an issue was created" without the issue service knowing or caring who's listening.

---

## What I learned

This project started as a way to build real backend fundamentals rather than another tutorial CRUD app. A few things that didn't click until I built them myself:

- **Concurrency bugs are invisible until you force them.** The issue-key race condition and the status-change lost-update both passed every manual test; only a script firing 20 parallel requests revealed the problem, and only reading the resulting SQL explained why.
- **Authorization has at least two different shapes.** "Is this user a member of this project" and "is this specifically *their* issue" are different questions that live in different layers — the first fits naturally in a guard, the second needs the loaded resource and belongs in the service.
- **N+1 queries are a habit to build, not a one-time fix.** Query logging during development caught more than one accidental N+1 that would have been invisible with ten rows of seed data and painful with ten thousand.
- **A green test doesn't mean the test works.** Every pure function and every rule in this codebase was deliberately broken once to confirm its test actually fails — several tests that looked correct on first write didn't.

---

## Architecture

```
┌─────────────┐      HTTP/JSON       ┌──────────────┐
│  Angular UI │ ───────────────────▶ │  NestJS API  │
│ (port 4200) │ ◀─────────────────── │ (port 3000)  │
└─────────────┘                      └──────┬───────┘
                                             │
                               ┌─────────────┼──────────────┐
                               ▼             ▼              ▼
                        ┌───────────┐  ┌──────────┐  ┌─────────────┐
                        │ Postgres  │  │  Event    │  │  Activity   │
                        │ (TypeORM) │  │  Emitter  │─▶│  Log Writer │
                        └───────────┘  └──────────┘  └─────────────┘
```

See [`docs/BOARDLY_ERD.png`](docs/BOARDLY_ERD.png) for the full entity-relationship diagram.

---

