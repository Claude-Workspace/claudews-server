# Claude WS Server

> Lightweight API server for Claude Workspace — backend-only with Socket.io streaming

**Status:** Alpha | **License:** MIT

## Features

- **30 API endpoints** across 8 groups: attempts, auth, checkpoints, commands, files, projects, search, tasks
- **Socket.io streaming** for real-time Claude agent output
- **Claude Agent SDK** integration with session management
- **SQLite + Drizzle ORM** — local-first database
- **Swagger UI** at `/docs/swagger` — OpenAPI 3.0 spec
- **API authentication** via `x-api-key` header (optional)

## Quick Start

```bash
git clone https://github.com/Claude-Workspace/claudews-server.git
cd claudews-server
pnpm install
pnpm dev
```

Open http://localhost:8556/docs/swagger

## Configuration

Create `.env` file:

```bash
# Server
PORT=8556
HOST=localhost

# Optional: API authentication
# API_ACCESS_KEY=your-secret-key

# Optional: Custom Claude CLI path
# CLAUDE_PATH=/path/to/claude

# Logging: debug, info, warn, error, silent
LOG_LEVEL=debug
```

## API Endpoints

| Group | Endpoints | Description |
|-------|-----------|-------------|
| `/api/auth` | `GET/POST /verify` | API key validation |
| `/api/projects` | CRUD + settings | Project management |
| `/api/tasks` | CRUD + reorder + stats | Task/Kanban cards |
| `/api/attempts` | CRUD + status + alive | Claude agent attempts |
| `/api/checkpoints` | list + backfill + rewind | Conversation snapshots |
| `/api/files` | list + content + search + upload | File operations |
| `/api/commands` | list + get + process | Claude commands |
| `/api/search` | content + files + chat-history | Search operations |

Full docs at `/docs/swagger` or `/api/api-docs` (JSON spec)

## Socket.io Events

**Client → Server:**
- `attempt:start` — Start new Claude attempt
- `attempt:cancel` — Cancel running attempt
- `attempt:subscribe` — Join attempt room
- `question:answer` — Respond to AskUserQuestion

**Server → Client:**
- `attempt:started` — Attempt created
- `attempt:finished` — Attempt completed/failed
- `output:json` — Streaming Claude output
- `status:usage` — Token/cost updates
- `question:ask` — AskUserQuestion prompt

## Development

```bash
pnpm dev          # Dev server (tsx)
pnpm build        # Production build
pnpm start        # Production server
pnpm typecheck    # TypeScript check
pnpm db:generate  # Drizzle migrations
```

## Tech Stack

- **Next.js 16** — API routes only (no frontend pages)
- **Socket.io 4.8** — WebSocket streaming
- **Claude Agent SDK** — Claude execution
- **Drizzle ORM** — SQLite database
- **Pino** — Structured logging
- **TypeScript** — Type safety

## Database

SQLite database at `./data/claudews-server.db` (auto-created)

Tables: `projects`, `tasks`, `attempts`, `attemptLogs`, `attemptFiles`, `checkpoints`, `appSettings`

## Production

```bash
# Using PM2
pnpm build
pm2 start pnpm --name "claudews-server" -- start
pm2 save
pm2 startup
```

## License

MIT — see LICENSE file
