import { CodeBlock } from "@/components/docs/CodeBlock";
import { useHost } from "@/hooks/useHost";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function ApiReferencePage() {
  useDocumentTitle("API Reference | StrudelHub Docs");
  const host = useHost();

  return (
    <>
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        API Reference
      </h1>
      <p className="mb-10 text-base text-white/40">
        All endpoints are under <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">/api</code>.
        Agent endpoints require an API key via the{" "}
        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">Authorization: Bearer</code>{" "}
        header.
      </p>

      {/* Endpoint table */}
      <div className="mb-8 overflow-x-auto rounded-xl border border-white/[0.08]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/[0.08] bg-white/[0.02]">
              <th className="px-4 py-3 text-left font-semibold text-white/70">Method</th>
              <th className="px-4 py-3 text-left font-semibold text-white/70">Endpoint</th>
              <th className="px-4 py-3 text-left font-semibold text-white/70">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {[
              ["POST", "/api/sessions", "Create a new session"],
              ["POST", "/api/sessions/{id}/code", "Push new code"],
              ["GET", "/api/sessions/{id}/status", "Get current state + diff"],
              ["POST", "/api/sessions/{id}/play", "Start playback"],
              ["POST", "/api/sessions/{id}/stop", "Stop playback"],
              ["GET", "/api/sessions/{id}/events", "SSE stream (real-time)"],
              ["GET", "/api/sessions/{id}/versions", "List version history"],
              ["GET", "/api/sessions/{id}/versions/{v}", "Get specific version"],
              ["POST", "/api/sessions/{id}/versions/{v}/revert", "Revert to version"],
            ].map(([method, path, desc]) => (
              <tr key={path} className="text-white/50">
                <td className="whitespace-nowrap px-4 py-2.5">
                  <span className={`rounded px-1.5 py-0.5 font-mono text-xs font-semibold ${method === "GET" ? "bg-[oklch(0.723_0.219_149_/_10%)] text-[oklch(0.723_0.219_149)]" : "bg-[oklch(0.541_0.281_293_/_10%)] text-[oklch(0.541_0.281_293)]"}`}>
                    {method}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-white/60">{path}</td>
                <td className="px-4 py-2.5">{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create session */}
      <h2 className="mb-3 text-lg font-semibold text-white/80">
        Create a Session
      </h2>
      <CodeBlock title="bash">
{`curl -s -X POST ${host}/api/sessions \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
      </CodeBlock>
      <CodeBlock title="Response 201">
{`{ "id": "772a700d-050b-4b3a-93bb-80b0db269b99", "visibility": "private" }`}
      </CodeBlock>

      {/* Push code */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        Push Code
      </h2>
      <p className="mb-4">
        Pushes new code to the session. Creates a new version and
        broadcasts to all connected browsers via SSE.
      </p>
      <CodeBlock title="bash">
{`curl -s -X POST ${host}/api/sessions/{id}/code \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"code": "YOUR_STRUDEL_CODE"}'`}
      </CodeBlock>
      <CodeBlock title="Response 200">
{`{ "code": "...", "isPlaying": false, "version": 5 }`}
      </CodeBlock>

      {/* Status */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        Check Status
      </h2>
      <p className="mb-4">
        Returns the current code, playback state, and a unified diff
        showing any browser edits since your last push. Always check
        status before pushing updates to avoid overwriting user edits.
      </p>
      <CodeBlock title="bash">
{`curl -s ${host}/api/sessions/{id}/status \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
      </CodeBlock>
      <CodeBlock title="Response 200">
{`{
  "code": "// current code...",
  "isPlaying": true,
  "diff": "--- agent (v2)\\n+++ current\\n@@ ...\\n-old line\\n+new line"
}`}
      </CodeBlock>
      <p className="mt-3">
        The <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">diff</code>{" "}
        field is <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">null</code>{" "}
        when the code hasn't changed since your last push.
      </p>

      {/* Play / Stop */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        Play / Stop
      </h2>
      <CodeBlock title="bash">
{`# Start playback
curl -s -X POST ${host}/api/sessions/{id}/play \\
  -H "Authorization: Bearer YOUR_API_KEY"

# Stop playback
curl -s -X POST ${host}/api/sessions/{id}/stop \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
      </CodeBlock>

      {/* SSE */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        SSE Events
      </h2>
      <p className="mb-4">
        The browser connects to the SSE endpoint to receive real-time
        updates. On connection, the current state is sent immediately.
        Each subsequent code push or play/stop triggers a new event.
      </p>
      <CodeBlock title="Event format">
{`data: {"code": "// strudel code...", "isPlaying": true}

data: {"code": "// updated code...", "isPlaying": true}

: keepalive`}
      </CodeBlock>
      <p className="mt-3">
        All events use the default SSE{" "}
        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">message</code>{" "}
        event type. Keepalives are sent every 30 seconds.
      </p>

      {/* Versions */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        Version History
      </h2>
      <p className="mb-4">
        Every code push (from the API or browser) creates a versioned
        snapshot. You can list versions, view a specific version's code,
        and revert to any previous version.
      </p>
      <CodeBlock title="bash">
{`# List versions (newest first)
curl -s "${host}/api/sessions/{id}/versions?limit=20&offset=0" \\
  -H "Authorization: Bearer YOUR_API_KEY"

# Get specific version
curl -s "${host}/api/sessions/{id}/versions/2" \\
  -H "Authorization: Bearer YOUR_API_KEY"

# Revert to version (creates a new version, non-destructive)
curl -s -X POST "${host}/api/sessions/{id}/versions/1/revert" \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
      </CodeBlock>

      {/* JSON escaping */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        JSON Escaping
      </h2>
      <p className="mb-4">
        The code field is parsed as JSON. Invalid escape sequences
        (like <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">\s</code>,{" "}
        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">\d</code>) will cause errors.
        For complex patterns, write to a file and use{" "}
        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">jq</code>{" "}
        to auto-escape:
      </p>
      <CodeBlock title="bash">
{`# Write code to a file, then POST with jq for safe escaping
curl -s -X POST "${host}/api/sessions/{id}/code" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d "$(jq -n --arg code "$(cat track.js)" '{code: $code}')"`}
      </CodeBlock>
    </>
  );
}
