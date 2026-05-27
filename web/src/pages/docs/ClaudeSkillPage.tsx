import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function ClaudeSkillPage() {
  useDocumentTitle("Connect with Claude | StrudelHub Docs");
  return (
    <>
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        Connect with Claude
      </h1>
      <p className="mb-10 text-base text-white/40">
        StrudelHub includes a downloadable{" "}
        <strong className="text-white/70">Claude Skill</strong> that
        teaches Claude how to create sessions, push Strudel code, and
        control playback through the API. Once installed, you can ask
        Claude to make music and it will drive StrudelHub directly.
      </p>

      <h2 className="mb-3 text-lg font-semibold text-white/80">
        1. Download the skill
      </h2>
      <p className="mb-6">
        Open any session and click the{" "}
        <strong className="text-white/70">AI Skill</strong> button
        (robot icon) in the toolbar. In the panel that appears, click
        the{" "}
        <strong className="text-white/70">.skill</strong> button to
        download the{" "}
        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">
          strudel-hub-session.skill
        </code>{" "}
        file. The file is pre-configured with your server's URL.
      </p>

      <h2 className="mb-3 text-lg font-semibold text-white/80">
        2. Add to Claude
      </h2>
      <p className="mb-6">
        In Claude (claude.ai), add the downloaded{" "}
        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">.skill</code>{" "}
        file as a skill. Claude will now understand the StrudelHub API
        and know how to interact with it.
      </p>

      <h2 className="mb-3 text-lg font-semibold text-white/80">
        3. Provide your API key
      </h2>
      <p className="mb-6">
        When chatting with Claude, provide your API key so it can
        authenticate with your StrudelHub account. Claude will use it
        in the{" "}
        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">
          Authorization: Bearer
        </code>{" "}
        header for all requests.
      </p>

      <h2 className="mb-3 text-lg font-semibold text-white/80">
        4. Start making music
      </h2>
      <p className="mb-2">
        Ask Claude to create a session and compose music. For example:
      </p>
      <ul className="list-disc space-y-2 pl-5 mb-4">
        <li>"Create a new session and make a lo-fi hip hop beat"</li>
        <li>"Write a techno track with a 909 drum pattern"</li>
        <li>"Make ambient music with piano and reverb"</li>
      </ul>
      <p>
        Claude will create the session, give you the URL to open in
        your browser, push Strudel code, and start playback — all
        through the API.
      </p>

      <div className="mt-8 rounded-xl border border-[oklch(0.541_0.281_293_/_20%)] bg-[oklch(0.541_0.281_293_/_5%)] p-4">
        <p className="text-sm text-white/60">
          <strong className="text-[oklch(0.541_0.281_293)]">Tip:</strong>{" "}
          The skill includes instructions for Claude to check the
          session status before each update, so it won't overwrite any
          edits you make in the browser.
        </p>
      </div>
    </>
  );
}
