import { EllipsisVertical } from "lucide-react";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function MusicXmlImportPage() {
  useDocumentTitle("MusicXML Import | StrudelHub Docs");
  return (
    <>
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        MusicXML Import
      </h1>
      <p className="mb-10 text-base text-white/40">
        Convert sheet music files into Strudel code directly in the
        browser. No server upload needed — the conversion happens
        entirely client-side.
      </p>

      <h2 className="mb-3 text-lg font-semibold text-white/80">
        How to import
      </h2>
      <ol className="list-decimal space-y-3 pl-5 mb-8">
        <li>
          Open a session and click the{" "}
          <strong className="text-white/70">three-dot menu</strong>{" "}
          (<EllipsisVertical className="inline h-3.5 w-3.5" aria-hidden="true" />) in
          the toolbar.
        </li>
        <li>
          Select{" "}
          <strong className="text-white/70">Upload MusicXML</strong>.
        </li>
        <li>
          Choose a{" "}
          <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">.xml</code>,{" "}
          <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">.musicxml</code>,
          or{" "}
          <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">.mxl</code>{" "}
          file from your computer.
        </li>
        <li>
          The generated Strudel code will appear in the editor. Review
          it, make any adjustments, and press play.
        </li>
      </ol>

      <h2 className="mb-3 text-lg font-semibold text-white/80">
        What gets converted
      </h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>All parts and voices are mapped to separate tracks</li>
        <li>
          Instruments are mapped to General MIDI sound banks
          (piano, strings, brass, drums, etc.)
        </li>
        <li>Repeats, voltas, D.C./D.S. navigation are expanded</li>
        <li>Tied notes are merged across bar lines</li>
        <li>
          Drum parts use standard Strudel drum names (bd, sd, hh, etc.)
        </li>
        <li>
          The output uses{" "}
          <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">arrange()</code>{" "}
          for timeline layout with{" "}
          <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-sm text-white/70">stack()</code>{" "}
          to play all voices together
        </li>
      </ul>
    </>
  );
}
