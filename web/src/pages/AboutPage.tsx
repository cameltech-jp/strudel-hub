import { PublicLayout } from "@/components/layout/PublicLayout";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

const FAQ_ITEMS = [
  {
    q: "Is StrudelHub free?",
    a: "Yes. StrudelHub is free to use. Create an account, get an API key, and start making music right away.",
  },
  {
    q: "Do I need to install anything?",
    a: "No. Everything runs in the browser — the editor, the audio engine, and even MusicXML conversion. Just open the site and play.",
  },
  {
    q: "What is Strudel?",
    a: "Strudel is an open-source music live-coding language that runs entirely in the browser using Web Audio. StrudelHub uses Strudel as its audio engine. Learn more at strudel.cc.",
  },
  {
    q: "How does the AI agent integration work?",
    a: "You create a session and an API key in StrudelHub, then give them to an AI assistant (like Claude). The assistant pushes Strudel code to your session via the REST API, and you hear the results in real time through SSE.",
  },
  {
    q: "Can I import sheet music?",
    a: "Yes. StrudelHub can convert MusicXML files (.xml, .musicxml, .mxl) into Strudel code directly in the browser. Open a session, click the three-dot menu, and select Upload MusicXML.",
  },
  {
    q: "What browsers are supported?",
    a: "StrudelHub works best in modern Chromium-based browsers (Chrome, Edge, Brave) and Firefox. Safari is supported but may have minor audio latency differences due to WebAudio implementation.",
  },
  {
    q: "Is my music code private?",
    a: "Yes. All sessions are private and only accessible to you unless you choose to make them public or publish them to the Explore gallery.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-white/[0.06]">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-[15px] font-medium text-white/80 transition-colors hover:text-white"
      >
        {q}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-white/30 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <p className="pb-4 text-[15px] leading-relaxed text-white/50">
          {a}
        </p>
      )}
    </div>
  );
}

export function AboutPage() {
  useDocumentTitle("About StrudelHub");
  return (
    <PublicLayout>
      <main className="relative z-10 mx-auto max-w-3xl px-6 pb-20 pt-8 sm:px-10">
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          About StrudelHub
        </h1>
        <p className="mb-10 text-base text-white/40">
          A collaborative platform for music live-coding.
        </p>

        <div className="space-y-8 text-[15px] leading-relaxed text-white/60">
          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              What is StrudelHub?
            </h2>
            <p>
              StrudelHub is a browser-based platform that lets you write, play,
              and share music using{" "}
              <a
                href="https://strudel.cc"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[oklch(0.541_0.281_293)] hover:underline"
              >
                Strudel
              </a>
              , an open-source music live-coding language. Everything runs in
              your browser — no downloads, no plugins, no setup.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              AI-powered music creation
            </h2>
            <p>
              What makes StrudelHub unique is its real-time API. Connect an AI
              assistant — like Claude — to your session, describe the music you
              want, and hear it played back instantly. The AI writes Strudel
              code, pushes it to your session, and the browser plays it in real
              time via Server-Sent Events.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              Import sheet music
            </h2>
            <p>
              Have a MusicXML file? Upload it and StrudelHub will convert it
              into playable Strudel code right in the browser — no server
              upload needed. Repeats, ties, multi-voice parts, and General MIDI
              instruments are all supported.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              Who built this?
            </h2>
            <p>
              StrudelHub is built by the Camel Tech Dev Team — a small
              group of music and code enthusiasts. We believe live-coding
              should be accessible to everyone — whether you write code by
              hand or let an AI do the heavy lifting.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-lg font-semibold text-white/80">
              Frequently Asked Questions
            </h2>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02]">
              <div className="px-5">
                {FAQ_ITEMS.map((item) => (
                  <FaqItem key={item.q} q={item.q} a={item.a} />
                ))}
              </div>
            </div>
          </section>
        </div>
      </main>
    </PublicLayout>
  );
}
