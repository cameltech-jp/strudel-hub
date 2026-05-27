import { CodeBlock } from "@/components/docs/CodeBlock";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function StrudelBasicsPage() {
  useDocumentTitle("Strudel Basics | StrudelHub Docs");
  return (
    <>
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        Strudel Basics
      </h1>
      <p className="mb-10 text-base text-white/40">
        <a
          href="https://strudel.cc"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[oklch(0.541_0.281_293)] hover:underline"
        >
          Strudel
        </a>{" "}
        is a music live-coding language that runs in the browser using
        Web Audio. StrudelHub uses Strudel as its audio engine — all
        code you write or push via the API is Strudel JavaScript.
      </p>

      <h2 className="mb-3 text-lg font-semibold text-white/80">
        Quick examples
      </h2>
      <CodeBlock title="Simple drum pattern">
{`$: s("bd sd hh hh").bank("RolandTR909")`}
      </CodeBlock>
      <CodeBlock title="Melody with effects">
{`$: note("c4 e4 g4 b4")
  .s("piano")
  .slow(2)
  .room(0.5)
  .delay(0.25)`}
      </CodeBlock>
      <CodeBlock title="Stacking multiple patterns">
{`$: stack(
  s("bd*4, [~ cp]*2, hh*8").bank("RolandTR909"),
  note("<c2 eb2 f2 g2>").s("sawtooth").lpf(600)
)`}
      </CodeBlock>

      <h2 className="mb-3 mt-8 text-lg font-semibold text-white/80">
        Learn more
      </h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <a
            href="https://strudel.cc/learn"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[oklch(0.541_0.281_293)] hover:underline"
          >
            Strudel Workshop
          </a>{" "}
          — Interactive tutorial covering all the basics
        </li>
        <li>
          <a
            href="https://strudel.cc/reference"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[oklch(0.541_0.281_293)] hover:underline"
          >
            Strudel Reference
          </a>{" "}
          — Full function and pattern reference
        </li>
        <li>
          <a
            href="https://strudel.cc/sounds"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[oklch(0.541_0.281_293)] hover:underline"
          >
            Sound Library
          </a>{" "}
          — Browse available sounds and samples
        </li>
      </ul>
    </>
  );
}
