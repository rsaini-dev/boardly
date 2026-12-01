# Boardly

A project management and issue tracking app (Kanban board, backlog, comments, activity log) built to practice full-stack fundamentals.

## Tech stack

- **Backend:** NestJS, TypeScript, TypeORM, PostgreSQL
- **Frontend:** Angular
- **Auth:** 15-minute JWT access tokens with rotating, HttpOnly refresh cookies (7-day rolling sessions)
- **Tooling:** Docker, Jest, GitHub Actions

## Features

- [x] Register and login with bcrypt, automatic access-token renewal, and refresh-session logout
- [x] Global auth guard with `@Public()` opt-out
- [x] Projects with role-based members (admin, member, viewer)
- [x] Project-level access control (guard plus `@Roles()`)
- [x] Consistent error format via a global exception filter
- [ ] Issues with keys like `BRD-12`
- [ ] Comments, labels and activity log
- [ ] Search, filters and pagination
- [ ] Kanban board (Angular)

## Getting started

```bash
# 1. Start Postgres
docker compose up -d

# 2. Run the backend
cd backend
cp .env.example .env
npm install
npm run start:dev

# 3. Run the frontend
cd ../frontend
npm install
npm start
```

API runs at `http://localhost:3000/api`, frontend at `http://localhost:4200`.

## Project structure

```
boardly/
├── backend/    NestJS API
├── frontend/   Angular app
└── docker-compose.yml
```

## What I learned

Short notes on transactions, migrations, auth flow and other concepts.