## Getting started

```bash
# 1. Start Postgres (port 5433)
docker compose up -d

# 2. Run the backend
cd boardly-be
copy .env.example .env      # on Mac/Linux: cp .env.example .env
npm install
npm run migration:run
npm run seed
npm run start:dev
```

API: `http://localhost:3000/api`

Dev logins (seeded): `alice@boardly.dev`, `bob@boardly.dev`, `carol@boardly.dev`, password `Password123!`

## Database design

![ERD](docs/BOARDLY_ERD.png)