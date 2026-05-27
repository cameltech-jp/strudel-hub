---
name: strudel-hub-session
description: "Control the Strudel REPL via session-based REST APIs on a remote server. Use when you need to create a live session, push code, start/stop playback, or check status on the remote Strudel server."
---

# Strudel Session API

Talk to the remote Strudel server at `{{HOST}}`.

**Authentication is optional.** Sessions can be either **public** (no auth needed) or **private** (requires an API key).

- **Public sessions** — no headers needed. Anyone with the session ID can read and write.
- **Private sessions** — include the API key header on every request:
```
Authorization: Bearer YOUR_API_KEY
```

**If an API key is provided, always use it** — it enables private sessions and ensures ownership. Only omit the header when no API key is available (public sessions).

---

## Endpoints

| Endpoint | Method | What it does |
|----------|--------|--------------|
| `/api/sessions` | POST | Create a new session |
| `/api/sessions/{id}/code` | POST | Push new code |
| `/api/sessions/{id}/status` | GET | Get current state |
| `/api/sessions/{id}/play` | POST | Start playback |
| `/api/sessions/{id}/stop` | POST | Stop playback |
| `/api/sessions/{id}/events` | GET | SSE stream (real-time updates) |
| `/api/sessions/{id}/versions` | GET | List version history (paginated) |
| `/api/sessions/{id}/versions/{v}` | GET | Get specific version with full code |
| `/api/sessions/{id}/versions/{v}/revert` | POST | Revert to a previous version |
| `/sessions/{id}` | GET | Browser page (give this URL to the user) |

**Real-time sync:** The browser connects to `/api/sessions/{id}/events` via Server-Sent Events. When you push code or trigger play/stop, the browser updates automatically.

---

## Typical Flow

1. Create a session
2. Give the user the live session URL to open in their browser
3. **Wait for the user to confirm they've opened the page and clicked the audio unlock overlay** — browsers block audio until a user gesture occurs
4. Push code
5. Play

---

## 1. Create a Session

Always start by creating a session. Store the returned ID for all subsequent requests.

```bash
curl -s -X POST {{HOST}}/api/sessions \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Response:**
```json
{"id": "772a700d-050b-4b3a-93bb-80b0db269b99"}
```

After creating the session, tell the user to open the live session URL:

```
{{HOST}}/sessions/{session_id}
```

**IMPORTANT:** Wait for the user to confirm they've opened the page before pushing code and playing. The page has an "Click anywhere to enable audio" overlay that must be dismissed first, otherwise audio will not play.

---

## IMPORTANT: User-Editable Code & Status Check Before Updates

The Strudel code in the session can be **edited manually by the user** directly in the browser editor. This means the code on the server may differ from what was last pushed via the API.

**Whenever the user requests a code update, ALWAYS call the status check endpoint first** (`GET /api/sessions/{id}/status`) to retrieve the current code before making changes. This ensures you are working with the latest version — including any manual edits the user may have made.

The status endpoint returns a `diff` field — a unified diff between your last pushed code and the current session code. Use this to see exactly what the user changed in the browser since your last push. When `diff` is `null`, the code is unchanged from your last version (or no agent versions exist yet).

---

## Error Handling

If the pushed code contains errors, the browser page displays a red error bar at the bottom of the editor (e.g., `Unexpected token (5:47)`). The bar includes a copy button so the user can copy the error message and paste it back to you for debugging. When the user sends you an error message, use it along with the current code (from `/status`) to diagnose and fix the issue.

---

## 2. Push Code

```bash
curl -s -X POST {{HOST}}/api/sessions/{session_id}/code \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"code": "YOUR_CODE_HERE"}'
```

---

## 3. Play / Stop

```bash
curl -s -X POST {{HOST}}/api/sessions/{session_id}/play \
  -H "Authorization: Bearer YOUR_API_KEY"

curl -s -X POST {{HOST}}/api/sessions/{session_id}/stop \
  -H "Authorization: Bearer YOUR_API_KEY"
```

---

## 4. Check Status

```bash
curl -s {{HOST}}/api/sessions/{session_id}/status \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Response:**
```json
{"code": "// current code...", "isPlaying": true, "diff": "--- agent (v2)\n+++ current\n@@ ...\n-old line\n+new line\n"}
```

- `diff` — Unified diff between your last pushed code and the current session code. `null` if unchanged or no agent versions exist.

---

## 5. Version History

Every code push creates a version. You can list versions, view a specific version's code, and revert to any previous version.

### List Versions

Returns versions newest-first, without code bodies (lightweight).

```bash
curl -s "{{HOST}}/api/sessions/{session_id}/versions?limit=20&offset=0" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Response:**
```json
{
  "versions": [
    {"version": 3, "source": "agent", "created_at": "2026-03-20T04:15:57.845797+00:00"},
    {"version": 2, "source": "browser", "created_at": "2026-03-20T04:15:56.699858+00:00"},
    {"version": 1, "source": "agent", "created_at": "2026-03-20T04:15:55.556508+00:00"}
  ],
  "total": 3
}
```

- `source` is `"agent"` (pushed via API) or `"browser"` (saved from the browser editor)
- Use `limit` and `offset` query params for pagination (max limit: 100)

### Get a Specific Version

Fetches the full code for a version.

```bash
curl -s "{{HOST}}/api/sessions/{session_id}/versions/2" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Response:**
```json
{
  "version": 2,
  "code": "// the full code at this version...",
  "source": "browser",
  "created_at": "2026-03-20T04:15:56.699858+00:00"
}
```

### Revert to a Version

Reverts the session to a previous version's code. This creates a **new version** (non-destructive) and broadcasts the change to connected browsers via SSE.

```bash
curl -s -X POST "{{HOST}}/api/sessions/{session_id}/versions/1/revert" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Response:**
```json
{
  "code": "// the code from version 1...",
  "revertedFrom": 1,
  "newVersion": 4
}
```

**Note:** The browser page also has a built-in History panel where users can browse and revert versions directly.

---

## JSON Escaping Rules (CRITICAL)

The API uses `JSON.parse()`. Invalid escape sequences will cause **500 errors**.

**Valid JSON escapes (these work):**
| Escape | Meaning |
|--------|---------|
| `\"` | Double quote |
| `\\` | Backslash |
| `\n` | Newline |
| `\t` | Tab |
| `\r` | Carriage return |
| `\/` | Forward slash |

**Invalid escapes (these BREAK the API):**
- `\x`, `\a`, `\s`, `\d`, `\w`, or any backslash + letter not in the table above
- Unescaped backslashes

**Examples:**

```bash
# GOOD - properly escaped
curl -s -X POST {{HOST}}/api/sessions/{session_id}/code \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"code": "$: s(\"bd sd hh hh\")"}'

# BAD - \s is not a valid JSON escape
curl -s -X POST {{HOST}}/api/sessions/{session_id}/code \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"code": "$: s(\"bd\sd\")"}'
```

**Rule of thumb:** If you need a literal backslash in the code, escape it as `\\`

---

## Pushing Code from a File

For complex patterns, write the code to a `.js` file first, then post it using `jq` to wrap the file contents into valid JSON. This avoids manual escaping entirely.

**Note:** `jq` must be installed. Install with `brew install jq` (macOS) or `apt-get install jq` (Linux).

```bash
# Read file and wrap into JSON, then POST
curl -s -X POST "{{HOST}}/api/sessions/{session_id}/code" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg code "$(cat track.js)" '{code: $code}')"
```

`jq -n --arg code "$(cat track.js)" '{code: $code}'` reads the file and produces properly escaped JSON automatically — no need to worry about quotes, newlines, or special characters.

---

## Full Example

```bash
# 1. Create session
SESSION=$(curl -s -X POST {{HOST}}/api/sessions \
  -H "Authorization: Bearer YOUR_API_KEY" | jq -r '.id')

# 2. Tell user to open: {{HOST}}/sessions/$SESSION
# 3. Wait for user to confirm they've opened and clicked the overlay

# 4. Push code
curl -s -X POST "{{HOST}}/api/sessions/$SESSION/code" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"code": "setcpm(130/4)\n\n$: s(\"bd*4, hh*8\").bank(\"RolandTR909\")\n\n$: note(\"<c2 g1 ab1 bb1>\").s(\"sawtooth\").lpf(400)"}'

# 5. Play
curl -s -X POST "{{HOST}}/api/sessions/$SESSION/play" \
  -H "Authorization: Bearer YOUR_API_KEY"

# 6. Update code (hot-reload while playing)
curl -s -X POST "{{HOST}}/api/sessions/$SESSION/code" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"code": "setcpm(140/4)\n\n$: s(\"bd*4, [~ cp]*2, hh*8\").bank(\"RolandTR909\")\n\n$: note(\"<c2 eb2 f2 g2>\").s(\"sawtooth\").lpf(600).lpenv(3)"}'

# 7. Stop
curl -s -X POST "{{HOST}}/api/sessions/$SESSION/stop" \
  -H "Authorization: Bearer YOUR_API_KEY"
```
