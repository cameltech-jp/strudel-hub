import { Link } from "react-router";
import { CodeBlock } from "@/components/docs/CodeBlock";
import { useHost } from "@/hooks/useHost";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function ApiUsagePage() {
  useDocumentTitle("How to Use the API | StrudelHub Docs");
  const host = useHost();

  return (
    <>
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        How to Use the API
      </h1>
      <p className="mb-10 text-base text-white/40">
        Control StrudelHub sessions programmatically — push code, start
        playback, and listen for changes in real time.
      </p>

      {/* 1. Get an API key */}
      <h2 className="mb-3 text-lg font-semibold text-white/80">
        1. Get an API key
      </h2>
      <p className="mb-4">
        API keys let scripts and AI agents interact with your sessions. Go
        to{" "}
        <Link to="/api-keys" className="text-[oklch(0.541_0.281_293)] hover:underline">
          API Keys
        </Link>{" "}
        in your dashboard and create a new key. The raw key is shown only
        once — copy and store it securely.
      </p>
      <p className="mb-2">
        Include the key in every request as a Bearer token:
      </p>
      <CodeBlock title="Example header">
        {`Authorization: Bearer your_api_key_here`}
      </CodeBlock>

      {/* 2. Create a session */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        2. Create a session
      </h2>
      <p className="mb-4">
        You can create sessions from the dashboard or via the API. The API
        returns a session ID that you'll use for all subsequent calls.
      </p>
      <CodeBlock title="bash">
{`curl -s -X POST ${host}/api/sessions \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
      </CodeBlock>
      <CodeBlock title="Response 201">
{`{ "id": "772a700d-050b-4b3a-93bb-80b0db269b99", "visibility": "private" }`}
      </CodeBlock>
      <p className="mt-4">
        Open the session in your browser to hear audio in real time:
      </p>
      <CodeBlock>
        {`${host}/sessions/{session_id}`}
      </CodeBlock>

      {/* 3. Push code */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        3. Push code
      </h2>
      <p className="mb-4">
        Send Strudel code to the session. The browser receives the update
        instantly via SSE and displays it in the editor.
      </p>
      <CodeBlock title="bash">
{`curl -s -X POST ${host}/api/sessions/{id}/code \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"code": "$: s(\\"bd sd hh hh\\").bank(\\"RolandTR909\\")"}'`}
      </CodeBlock>

      {/* 4. Start playback */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        4. Start playback
      </h2>
      <p className="mb-4">
        Once you've pushed code, tell the browser to start (or stop) playing:
      </p>
      <CodeBlock title="bash">
{`# Start playback
curl -s -X POST ${host}/api/sessions/{id}/play \\
  -H "Authorization: Bearer YOUR_API_KEY"

# Stop playback
curl -s -X POST ${host}/api/sessions/{id}/stop \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
      </CodeBlock>
      <p className="mt-4">
        The browser evaluates and plays the audio locally — the server
        only coordinates the state. You can push new code at any time and
        it hot-reloads while playing.
      </p>

      {/* 5. Check session status */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        5. Check session status
      </h2>
      <p className="mb-4">
        Before pushing an update, check whether the user has edited the
        code in the browser. The{" "}
        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">
          diff
        </code>{" "}
        field shows what changed since your last push.
      </p>
      <CodeBlock title="bash">
{`curl -s ${host}/api/sessions/{id}/status \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
      </CodeBlock>
      <CodeBlock title="Response 200">
{`{
  "code": "// current code...",
  "isPlaying": true,
  "diff": null
}`}
      </CodeBlock>

      {/* 6. Version history */}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-white/80">
        6. Version history
      </h2>
      <p className="mb-4">
        Every code push creates a versioned snapshot. You can list
        versions, inspect a specific one, or revert to a previous version.
      </p>
      <CodeBlock title="bash">
{`# List versions (newest first)
curl -s "${host}/api/sessions/{id}/versions?limit=20&offset=0" \\
  -H "Authorization: Bearer YOUR_API_KEY"

# Revert to a specific version
curl -s -X POST "${host}/api/sessions/{id}/versions/1/revert" \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
      </CodeBlock>

      {/* Next steps */}
      <div className="mt-10 rounded-xl border border-white/[0.08] bg-white/[0.02] px-5 py-4">
        <p className="text-sm font-semibold text-white/70">Next steps</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>
            <Link
              to="/docs/api-reference"
              className="text-[oklch(0.541_0.281_293)] hover:underline"
            >
              API Reference
            </Link>{" "}
            — full endpoint documentation with response schemas.
          </li>
          <li>
            <Link
              to="/docs/claude-skill"
              className="text-[oklch(0.541_0.281_293)] hover:underline"
            >
              Connect with Claude
            </Link>{" "}
            — give Claude your API key and let it compose music for you.
          </li>
        </ul>
      </div>
    </>
  );
}
