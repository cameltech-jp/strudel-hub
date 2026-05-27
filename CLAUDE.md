# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

StrudelHub — a real-time collaborative Strudel live-coding platform. An AI agent creates sessions and pushes Strudel code via REST API; browser users receive real-time updates via SSE to play audio using the `<strudel-editor>` web component.

## Architecture

```
Agent (HTTP POST) → FastAPI Server (PostgreSQL + LISTEN/NOTIFY) → All Instances (SSE push) → Browser (React SPA + Strudel audio)
```

### Components

- **server/** — Python FastAPI backend with SSE, PostgreSQL persistence (SQLAlchemy Core + Alembic), JWT cookie + per-user API key auth
- **web/** — React + TypeScript SPA with Strudel editor integration, Tailwind CSS, shadcn/ui
- **infra/** — AWS CDK (TypeScript) deploying ECS Fargate, RDS PostgreSQL, ALB, WAF

## Common Commands

### Server (Python)

```bash
cd server

# Install dependencies (uses uv)
uv sync

# Run locally
uv run strudel-hub

# Server runs at http://0.0.0.0:8000

# Database migrations (Alembic)
uv run alembic upgrade head          # Apply migrations (fresh DB)
uv run alembic stamp head            # Mark existing DB as current
uv run alembic revision --autogenerate -m "description"  # New migration
```

### Web (React)

```bash
cd web

# Install dependencies
npm install

# Dev server (proxies /api to localhost:8000)
npm run dev

# Production build
npm run build

# Initialize shadcn/ui components
npx shadcn@latest add button card dialog
```

### Infrastructure (CDK)

```bash
cd infra

npm install
npm run build

# Deploy
DEPLOY_ENV=dev npx cdk deploy
DEPLOY_ENV=prod npx cdk deploy
```

### Docker

```bash
cd server
docker build -t strudel-hub .
docker run -p 8000:8000 -e JWT_SECRET=your_secret -e DB_PASSWORD=your_password strudel-hub
```

## API Endpoints

### Auth & API Key Management
| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `POST` | `/api/auth/register` | No | Register new user, sends confirmation email |
| `POST` | `/api/auth/confirm` | No | Confirm email via token, auto-login (sets JWT cookie) |
| `POST` | `/api/auth/resend-confirmation` | No | Resend confirmation email |
| `POST` | `/api/auth/forgot-password` | No | Send password reset email (always 200, anti-enumeration) |
| `POST` | `/api/auth/reset-password` | No | Reset password via token (no auto-login) |
| `POST` | `/api/auth/login` | No | Email + password login, sets JWT cookie |
| `POST` | `/api/auth/logout` | No | Clears JWT cookie |
| `GET` | `/api/auth/me` | Cookie | Get current user info |
| `PATCH` | `/api/auth/profile` | Cookie | Update username |
| `GET` | `/api/keys` | Cookie | List user's API keys |
| `POST` | `/api/keys` | Cookie | Create new API key (returns raw key once) |
| `DELETE` | `/api/keys/{id}` | Cookie | Revoke an API key |

### Session Endpoints
| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/sessions` | Cookie | List user's sessions (`?q=` search by name/ID) |
| `POST` | `/api/sessions` | Cookie/API key | Create a new session (owner = authenticated user) |
| `GET` | `/api/sessions/{id}` | Cookie + owner | Get session metadata (name, created_at) |
| `PATCH` | `/api/sessions/{id}` | Cookie + owner | Rename session (browser only) |
| `DELETE` | `/api/sessions/{id}` | Cookie + owner | Delete session and all versions |
| `GET` | `/api/sessions/{id}/events` | Cookie + owner | SSE stream |
| `GET` | `/api/sessions/{id}/status` | API key + owner | Get session state |
| `POST` | `/api/sessions/{id}/code` | API key + owner | Update code (agent) |
| `POST` | `/api/sessions/{id}/sync` | Cookie + owner | Sync from browser |
| `POST` | `/api/sessions/{id}/play` | API key + owner | Start playback |
| `POST` | `/api/sessions/{id}/stop` | API key + owner | Stop playback |
| `GET` | `/api/sessions/{id}/versions` | Cookie + owner | List versions (paginated) |
| `GET` | `/api/sessions/{id}/versions/{v}` | Cookie + owner | Get specific version |
| `POST` | `/api/sessions/{id}/versions/{v}/revert` | API key + owner | Revert to version |
| `GET` | `/api/recorder` | No | Recorder iframe HTML |
| `GET` | `/health` | No | Health check |

Browser auth uses HTTP-only JWT cookies (sent automatically with all requests including EventSource). Agent auth uses per-user API keys via `Authorization: Bearer` header. Both resolve to a user_id; sessions are owned by their creator.

## Key Architecture Details

### SSE Broadcasting

- Agent POSTs code → write to PostgreSQL + `pg_notify('strudel_sessions', session_id)` → all instances receive notification → push to local SSE subscribers
- Browser sync (POST /sync) writes to DB but does NOT send NOTIFY to prevent feedback loops
- SSE events are typed: `{type: "update"}`, `{type: "draft"}`, `{type: "deleted"}`

### Database Schema

SQLAlchemy Core table definitions in `server/strudel_hub/models/tables.py`. Schema migrations via Alembic (`server/alembic/`).

- `users` — id (UUID), email (unique), password_hash, email_confirmed (bool, default true), username (unique, case-insensitive via functional index), timestamps
- `api_keys` — id (UUID), user_id (FK), key_hash (SHA-256), name, created_at, last_used_at
- `strudel_sessions` — id (UUID), owner_id (FK to users), name, code, is_playing, visibility, agent_mode ('auto'|'review'), draft_code (nullable), draft_created_at (nullable), timestamps
- `strudel_session_versions` — session_id (UUID FK), version, code, source (agent/browser), timestamp

Repository (`services/repository.py`) uses SQLAlchemy Core expressions, returns typed dataclasses (`UserRow`, `ApiKeyRow`, `SessionRow`, `VersionRow`).
LISTEN/NOTIFY stays on raw asyncpg — SQLAlchemy has no support for it. Dedicated asyncpg connection in `DatabaseService`.
DB is always required (no memory-only fallback). `session_id` is `uuid.UUID` throughout.
All session mutations from routes must go through `StrudelSessionStore` methods (not `_repository` directly) to keep the in-memory cache consistent.

### Authentication

Two authentication methods, both resolving to a user identity:

1. **Cookie JWT** (browser): `POST /api/auth/login` sets an HTTP-only `strudel_session` cookie with a HS256 JWT. Sent automatically with all requests including EventSource SSE connections.
2. **Per-user API keys** (agent): Users create API keys via the UI (`/api-keys`). Agent sends via `Authorization: Bearer <key>` header. Keys are SHA-256 hashed in the database.

Both methods resolve to a `user_id` via the `AuthMiddleware` (ContextVars: `_current_user_id`, `_auth_method`). Sessions have an `owner_id` FK to users — all session endpoints verify ownership.

- Agent endpoints (status, code, play, stop, revert): require API key auth method + owner match
- Browser endpoints (SSE, sync, versions, session list): require cookie auth method + owner match
- Session creation: either auth method, owner always set from resolved user
- Self-service registration at `/register` with email confirmation via SendGrid. Users can also be added via `uv run python scripts/create_user.py --email user@example.com --password secret [--username myname]` (pre-confirmed, username auto-generated from email if omitted)

## Configuration

See `server/.env.example` for all environment variables:
- `JWT_SECRET` — Required. Random string (32+ chars) for JWT signing
- `COOKIE_SECURE` — Set `true` in production (HTTPS). Default `false` for local dev
- `CORS_ORIGINS` — Comma-separated allowed origins. Default `http://localhost:5173`
- `DB_PASSWORD` — Required for PostgreSQL connection
- `DATABASE_URL` — Full PostgreSQL DSN (takes precedence over individual DB_* vars)
- `SENDGRID_API_KEY` — SendGrid API key for confirmation emails. If unset, confirmation URLs are logged to console
- `EMAIL_FROM` — Sender email address. Default `info@cameltech.jp`
- `APP_BASE_URL` — Public-facing URL for email links. Default `http://localhost:5173`

### Web Architecture

React SPA (Vite + Tailwind CSS). Key: `pages/` (LoginPage, RegisterPage, ConfirmEmailPage, SessionList, SessionView, ApiKeysPage, AccountPage), `components/` (StrudelEditor, HistoryPanel, ErrorBar, RecordingToast, auth/ProtectedRoute, auth/AuthLayout, ui/EditableText), `contexts/` (AuthContext), `hooks/` (useSSE, useSession, useAudioRecorder), `lib/` (api, musicxml-converter, audio-recorder). StrictMode is disabled — `<strudel-editor>` renders CodeMirror in the light DOM via `parentElement.insertBefore` and doesn't support double-mount cycles. Auth uses `AuthProvider` context with cookie-based JWT. `ProtectedRoute` redirects unauthenticated users to `/login`. `AuthLayout` is a shared two-column layout used by LoginPage and RegisterPage.

### SSG Pipeline

Build: `tsc -b → vite build → vite build --ssr entry-ssg.tsx → node prerender.mjs`. Adding a new static page requires changes to **4 places**: `App.tsx` (client route), `entry-ssg.tsx` (SSR route — must mirror App.tsx), `prerender.mjs` routes array (title/description/meta), and the page component itself. Sitemap (`dist/sitemap.xml`) and RSS (`dist/blog/rss.xml`) are auto-generated by `prerender.mjs` — do NOT hand-edit `public/sitemap.xml`. Hydration: `main.tsx` checks `data-ssg-path` on `#root` to decide `hydrateRoot` vs `createRoot`. Auth-conditional rendering in SSG pages must use a `mounted` guard (see `PublicLayout.tsx`) to avoid hydration mismatches.

### Blog

Markdown-based, zero external dependencies. Posts live in `web/src/content/posts/*.md` with YAML frontmatter (`title`, `slug`, `date`, `author`, `tags`, `excerpt`, `coverImage`). Loaded at build time via `import.meta.glob` with `eager: true` in `web/src/lib/blog.ts`. Cover images go in `web/public/blog/`. Adding a new post only requires creating the `.md` file — routes, sitemap, and RSS update automatically on next build. Markdown rendered with `react-markdown` + `remark-gfm` (already installed). Blog prose styled via `.blog-markdown` scoped CSS in `index.css` (follows `.skill-markdown` pattern).

### MusicXML Converter

Client-side only (no server-side converter). Located at `web/src/lib/musicxml-converter/` — a 5-stage pipeline:

1. **parse.ts** — Load MusicXML (.xml/.musicxml/.mxl via JSZip), extract parts and measures
2. **normalize.ts** — Expand repeats, voltas, D.C./D.S./Coda navigation, split voices
3. **quantize.ts** — Convert notes to Strudel bars with slot-based durations
4. **ties.ts** — Merge tied notes within and across measures
5. **emit.ts** — Generate Strudel JS code with arrange() timeline, GM sound mapping

Uses browser-native `DOMParser` for XML and `JSZip` for .mxl archives. No server dependency.

### Audio Recording

Client-side audio recording via hidden `<iframe>` at `/api/recorder`. Located at `web/src/lib/audio-recorder/` and `web/src/hooks/useAudioRecorder.ts`:

- **sound-extraction.ts** — Extract sample/bank names from Strudel code for preloading
- **duration-parser.ts** — Auto-detect recording duration from code (parses setcpm/setcps, counts arrange/note/cat patterns)
- **mp3-converter.ts** — WebM to MP3 conversion via mediabunny WASM encoder
- **useAudioRecorder.ts** — React hook managing the recording state machine:
  1. Extract samples → preload in throwaway iframe → wait for HTTP cache to fill
  2. Create fresh recording iframe → AudioContext monkey-patch captures audio to MediaRecorder
  3. Timer expires → stop recording → receive WebM blob via postMessage
  4. Convert WebM to MP3 client-side → trigger download

The `RecordingToast` component shows progress during recording.
