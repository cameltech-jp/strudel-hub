import { Link } from "react-router";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function GettingStartedPage() {
  useDocumentTitle("Getting Started | StrudelHub Docs");
  return (
    <>
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        Getting Started
      </h1>
      <p className="mb-10 text-base text-white/40">
        A quick walkthrough to get you up and running with StrudelHub.
      </p>

      {/* 1. Create an account */}
      <h2 className="mb-3 text-lg font-semibold text-white/80">
        1. Create an account
      </h2>
      <p className="mb-2">
        Head to the{" "}
        <Link to="/register" className="text-[oklch(0.541_0.281_293)] hover:underline">
          registration page
        </Link>{" "}
        and sign up with your email address and a username. After
        submitting, you'll receive a confirmation email — click the link
        inside to activate your account.
      </p>
      <p className="mb-8">
        Once confirmed, log in and you'll land on your dashboard.
      </p>

      {/* 2. The Dashboard */}
      <h2 className="mb-3 text-lg font-semibold text-white/80">
        2. Your dashboard
      </h2>
      <p className="mb-2">
        The dashboard is your home base. It shows all the sessions you've
        created, with the most recently updated ones at the top. From here
        you can search through your sessions, rename or delete them, and
        create new ones.
      </p>
      <p className="mb-4">
        You'll also find links to{" "}
        <Link to="/api-keys" className="text-[oklch(0.541_0.281_293)] hover:underline">
          API Keys
        </Link>{" "}
        and{" "}
        <Link to="/account" className="text-[oklch(0.541_0.281_293)] hover:underline">
          Account Settings
        </Link>{" "}
        in the sidebar.
      </p>

      {/* 3. Create a session */}
      <h2 className="mb-3 text-lg font-semibold text-white/80">
        3. Create your first session
      </h2>
      <p className="mb-4">
        Click the <strong className="text-white/70">New Session</strong>{" "}
        button in the top-right corner of your dashboard. A new session is
        created immediately and you'll be taken to the session editor.
      </p>
      <img
        src="/docs/dashboard.webp"
        alt="StrudelHub dashboard with arrow pointing to the New Session button"
        className="mb-4 w-full rounded-xl border border-white/[0.08]"
      />
      <p className="mb-8">
        Each session has its own unique URL that you can bookmark or share.
      </p>

      {/* 4. The Session Editor */}
      <h2 className="mb-3 text-lg font-semibold text-white/80">
        4. The session editor
      </h2>
      <p className="mb-3">
        The session editor is where the music happens. It has a few key
        areas:
      </p>
      <ul className="mb-3 list-disc space-y-2 pl-5">
        <li>
          <strong className="text-white/70">Code editor</strong> — write
          Strudel code here. Syntax highlighting and auto-complete are
          built in.
        </li>
        <li>
          <strong className="text-white/70">Toolbar</strong> — play, stop,
          and save your code. You can also rename the session and copy its
          ID from here.
        </li>
        <li>
          <strong className="text-white/70">Connection indicator</strong>{" "}
          — shows whether your browser is connected to the server for
          real-time updates.
        </li>
      </ul>
      <p className="mb-8">
        Changes you make in the editor are local until you hit{" "}
        <strong className="text-white/70">Save</strong>. Saving creates a
        new version snapshot so you can always go back.
      </p>

      {/* 5. Playing music */}
      <h2 className="mb-3 text-lg font-semibold text-white/80">
        5. Playing music
      </h2>
      <p className="mb-2">
        Write some Strudel code in the editor — for example, a simple drum
        pattern — and click the{" "}
        <strong className="text-white/70">Play</strong> button. Audio plays
        directly in your browser, no plugins needed.
      </p>
      <p className="mb-4">
        While playing, you can edit the code and click{" "}
        <strong className="text-white/70">Update</strong> to hot-reload
        your changes without stopping playback.
      </p>
      <img
        src="/docs/session-editor.webp"
        alt="StrudelHub session editor with code and playback controls"
        className="mb-4 w-full rounded-xl border border-white/[0.08]"
      />
      <p className="mb-8">
        If you're new to the Strudel language, check out the{" "}
        <Link
          to="/docs/strudel-basics"
          className="text-[oklch(0.541_0.281_293)] hover:underline"
        >
          Strudel Basics
        </Link>{" "}
        page for some quick examples.
      </p>

      {/* 6. More features */}
      <h2 className="mb-3 text-lg font-semibold text-white/80">
        6. More to explore
      </h2>
      <p className="mb-3">
        The session editor has several more features you can access from
        the toolbar and the overflow menu (<strong className="text-white/70">⋮</strong>):
      </p>
      <ul className="mb-3 list-disc space-y-2 pl-5">
        <li>
          <strong className="text-white/70">Version history</strong> —
          browse and revert to any previous version of your code.
        </li>
        <li>
          <strong className="text-white/70">Audio recording</strong> —
          record what you hear and download it as an MP3.
        </li>
        <li>
          <strong className="text-white/70">MusicXML import</strong> —
          upload a MusicXML file and convert it to Strudel code.
        </li>
        <li>
          <strong className="text-white/70">Publish to Explore</strong> —
          share your creation in the public{" "}
          <Link
            to="/explore"
            className="text-[oklch(0.541_0.281_293)] hover:underline"
          >
            Explore
          </Link>{" "}
          gallery.
        </li>
        <li>
          <strong className="text-white/70">Visibility settings</strong> —
          make your session public so others can listen or collaborate.
        </li>
      </ul>
      <img
        src="/docs/session-menu.webp"
        alt="Session overflow menu showing upload, download, and publish options"
        className="mb-3 w-full rounded-xl border border-white/[0.08]"
      />

      {/* Next steps */}
      <div className="mt-10 rounded-xl border border-white/[0.08] bg-white/[0.02] px-5 py-4">
        <p className="text-sm font-semibold text-white/70">Next steps</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>
            <Link
              to="/docs/claude-skill"
              className="text-[oklch(0.541_0.281_293)] hover:underline"
            >
              Connect with Claude
            </Link>{" "}
            — let Claude write and play music for you.
          </li>
          <li>
            <Link
              to="/docs/api-usage"
              className="text-[oklch(0.541_0.281_293)] hover:underline"
            >
              How to use the API
            </Link>{" "}
            — control sessions programmatically with an AI agent or script.
          </li>
          <li>
            <Link
              to="/docs/strudel-basics"
              className="text-[oklch(0.541_0.281_293)] hover:underline"
            >
              Strudel Basics
            </Link>{" "}
            — learn the fundamentals of Strudel code.
          </li>
        </ul>
      </div>
    </>
  );
}
