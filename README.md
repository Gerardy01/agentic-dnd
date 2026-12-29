# Agentic D&D

A solo, text-based RPG where an AI plays the Dungeon Master. The AI reads and changes a persistent game database through tools, so NPCs, items, quests and places are real records and not just things it remembers saying.

## Features

- **Campaigns:** the AI generates a world with a map, areas, places, factions, classes, races, NPCs, items and spells.
- **Workshop:** build your own world as a blueprint and start campaigns from it.
- **Characters:** step-by-step creation, or let the AI roll one for you.
- **Play:** free-form actions, ability checks and saving throws, turn-based combat, quests, inventory, spells and chapter memory.
- **Accounts:** registration and login with email codes, and account settings.
- **Phone, tablet and desktop** layouts, with a dark mode.

## Tech stack

| Part | Built with |
|---|---|
| Client | React 19, TypeScript, Vite, Ant Design, Zustand, i18next |
| Server | Node.js, Express, TypeScript, Sequelize, Zod |
| Database | PostgreSQL 17 with pgvector |
| AI | OpenAI API |

## Getting started

### Requirements

- Node.js 22.12 or newer
- Docker with Compose, or your own PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension
- An OpenAI API key

### 1. Database and server

```bash
cd server
npm install
cp .env.example .env    # then edit it, see below
docker compose up -d    # starts PostgreSQL on 127.0.0.1:5432
npm run db:migrate
npm run dev             # http://localhost:5001
```

Set `DB_PASSWORD` in `.env` to the same value as `POSTGRES_PASSWORD` in `docker-compose.yml`.

To check that the server can reach the database, open <http://localhost:5001/api/health>.

### 2. Client

In a second terminal:

```bash
cd client
npm install
cp .env.example .env
npm run dev             # http://localhost:5173
```

The Vite dev server forwards `/api` to the server on port 5001. To open the app from another device, such as your phone, use `npm run dev:expose`.

## Configuration

Server settings live in `server/.env`.

| Variable | Purpose |
|---|---|
| `PORT` | Server port (default `5001`). If you change it, change the proxy in `client/vite.config.ts` too. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | PostgreSQL connection |
| `JWT_SECRET` | Signs login tokens. Always set your own long random value. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google sign-in, see below |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Outgoing email for verification codes |
| `OPENAI_API_KEY` | Needed for anything the AI generates |
| `OPENAI_MODEL` | Model for content generation (default `gpt-4o-mini`) |
| `OPENAI_AGENT_MODEL` | Model for the Dungeon Master. Falls back to `OPENAI_MODEL`. |
| `OPENAI_EMBEDDING_MODEL` | Optional embedding model override |
| `OPENAI_MAX_CONCURRENT_REQUESTS` | Optional limit on parallel AI requests |
| `AGENT_LOG` | `true` writes what is sent to the model into `logs/agent/` |

The client has one setting in `client/.env`: `VITE_API_BASE_URL` (default `/api/v1`).

**Google sign-in:** create an OAuth client of type *Web application* in the [Google Cloud console](https://console.cloud.google.com/apis/credentials). Under *Authorized redirect URIs* add the address the app is opened on plus `/api/v1/login/google/callback`, such as `http://localhost:5173/api/v1/login/google/callback`. Google accepts only `localhost` or an `https` domain there, not an IP address. Put the client ID, the client secret and that same URI in `server/.env` and restart the server. Until then the button leads back to the login page with an error. Signing in with an unknown email registers it, and the emailed code is still asked for.

**Without SMTP:** leave `SMTP_USER` and `SMTP_PASS` empty and read the verification codes in the server's console.

## Scripts

| Where | Command | What it does |
|---|---|---|
| server | `npm run dev` | Start with auto-reload |
| server | `npm run build` / `npm start` | Compile to `dist/` and run it |
| server | `npm run db:migrate` | Apply new migrations |
| server | `npm run db:migrate:undo` | Undo the last migration |
| client | `npm run dev` | Start the dev server |
| client | `npm run build` | Type-check and build to `dist/` |
| client | `npm run lint` | Lint with oxlint |

## Project layout

```
client/            React app
  src/pages/       One file per screen
  src/components/  UI, grouped by area
  src/hooks/       Page and component logic
server/
  src/routes/          API routes, under /api/v1
  src/controller/      Request handling
  src/orchestration/   Flows across services, including the AI agent
  src/services/        Business logic
  src/repositories/    Database access
  src/constants/prompt/  Prompts sent to the AI
  migrations/          Database schema
```

## Deployment notes

- Serve the built client and forward `/api` to the server from the same origin.
- The server only trusts `X-Forwarded-For` from a proxy on the same machine.
- Before going public, remove the email logging in `server/src/provider/emailProvider.ts`. It prints every message, verification codes included, to the console.

## Design documents

[PRD.md](PRD.md) (product), [TDD.md](TDD.md) (technical design) and [PLAN.md](PLAN.md) (play page progress). These are planning documents, so parts of them may be behind the code.
