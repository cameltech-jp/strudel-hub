# StrudelHub

A real-time collaborative live-coding platform built on [Strudel](https://strudel.cc). AI agents create sessions and push Strudel code via a REST API; browser users receive real-time updates over SSE and play audio using the `<strudel-editor>` web component.

```
Agent (HTTP POST) → FastAPI Server (PostgreSQL + LISTEN/NOTIFY) → All Instances (SSE push) → Browser (React SPA + Strudel audio)
```

## Repository layout

- **`server/`** — Python FastAPI backend (SSE, PostgreSQL persistence via SQLAlchemy Core + Alembic, JWT cookie + per-user API key auth)
- **`web/`** — React + TypeScript SPA (Vite, Tailwind CSS, shadcn/ui, Strudel editor integration)

## Running locally

### Backend

```bash
cd server
uv sync
uv run alembic upgrade head       # apply migrations against a fresh DB
uv run strudel-hub                 # → http://localhost:8000
```

Required env vars are documented in `server/.env.example`.

### Frontend

```bash
cd web
npm install
npm run dev                        # → http://localhost:5173 (proxies /api → :8000)
```

## License

StrudelHub is licensed under the **GNU Affero General Public License v3.0 or later** (AGPL-3.0-or-later). See [`LICENSE`](./LICENSE) for the full text.

Copyright (C) 2026 CamelTech Dev Team

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It is distributed in the hope that it will be useful, but **WITHOUT ANY WARRANTY**; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU AGPL for details.

### Why AGPL?

StrudelHub embeds [Strudel](https://strudel.cc) — specifically the [`@strudel/repl`](https://www.npmjs.com/package/@strudel/repl) web component, loaded into every browser session — which is itself licensed under AGPL-3.0-or-later. When StrudelHub serves its frontend to a user's browser, it conveys a combined work that contains Strudel, so the AGPL's copyleft terms extend to StrudelHub. We comply by releasing the project under the same license.

### Source code

The complete corresponding source for this project is available at:

**<https://github.com/cameltech-jp/strudel-hub>**

A "Source" link is also surfaced in the application UI per AGPL §13.

### Upstream credits

- **Strudel** — © the Strudel authors, AGPL-3.0-or-later. Upstream: <https://codeberg.org/uzu/strudel>
- Additional third-party dependencies retain their own licenses; see `web/package.json` and `server/pyproject.toml`.

## Contributing

Pull requests and issues are welcome on this public repository. Note: canonical development happens in a private monorepo (which also contains deployment infrastructure that is not part of the AGPL-covered work). Accepted PRs are merged into the private monorepo and re-published here on the next release, so the merged commit on this side may appear with a different SHA than the one in your PR.
