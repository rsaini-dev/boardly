# Boardly

A project management and issue tracking app (Kanban board, backlog, comments, activity log) built to practice full-stack fundamentals.

## Tech stack

- **Backend:** NestJS, TypeScript, TypeORM, PostgreSQL
- **Frontend:** Angular
- **Auth:** JWT access and refresh tokens
- **Tooling:** Docker, Jest, GitHub Actions

## Features

- [ ] Register and login with JWT
- [ ] Projects with role-based members (Admin, Member, Viewer)
- [ ] Issues with keys like `BRD-12`, status, priority and assignee
- [ ] Kanban board with drag and drop
- [ ] Comments, labels and activity log
- [ ] Search, filters and pagination

Tick these off as you finish them.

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