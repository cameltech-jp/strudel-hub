import { Link, useNavigate } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { createSession, getFeaturedPieces, type PieceSummary } from "@/lib/api";
import { PieceCard } from "@/components/explore/PieceCard";
import { PublicLayout } from "@/components/layout/PublicLayout";
import {
  Zap,
  Play,
  History,
  Mic,
  FileMusic,
  Key,
  Code,
  ArrowRight,
  Terminal,
  Radio,
  Layers,
  ChevronRight,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/*  Waveform Visualizer (extended version for hero)                    */
/* ------------------------------------------------------------------ */
function HeroWaveform() {
  const bars = 40;
  const durations = Array.from(
    { length: bars },
    (_, i) => 0.6 + ((i * 7 + 3) % 11) * 0.1,
  );
  const delays = Array.from(
    { length: bars },
    (_, i) => ((i * 13 + 5) % 17) * 0.04,
  );
  const heights = Array.from(
    { length: bars },
    (_, i) => 15 + ((i * 11 + 7) % 19) * 4,
  );

  return (
    <div className="flex items-end justify-center gap-[2px] h-24 sm:h-32 opacity-50">
      {Array.from({ length: bars }).map((_, i) => (
        <div
          key={i}
          className="waveform-bar w-[3px] sm:w-[4px] rounded-full"
          style={{
            height: `${heights[i]}%`,
            animationName: `waveform-${(i % 3) + 1}`,
            animationDuration: `${durations[i]}s`,
            animationDelay: `${delays[i]}s`,
            background: `linear-gradient(to top, oklch(0.541 0.281 293), oklch(0.723 0.219 149 / ${0.4 + (i / bars) * 0.6}))`,
          }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Typewriter code animation                                          */
/* ------------------------------------------------------------------ */
const CODE_LINES = [
  'note("c3 eb3 g3 bb3")',
  '  .s("piano")',
  '  .slow(2)',
  '  .room(0.5)',
  '  .delay(0.25)',
  "",
  'note("c4 eb4 g4")',
  '  .s("supersaw")',
  '  .lpf(800)',
  '  .gain(0.6)',
];

function TypewriterCode() {
  const [lines, setLines] = useState<string[]>([]);
  const [currentLine, setCurrentLine] = useState(0);
  const [currentChar, setCurrentChar] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentLine >= CODE_LINES.length) {
      // Reset after a pause
      const timeout = setTimeout(() => {
        setLines([]);
        setCurrentLine(0);
        setCurrentChar(0);
      }, 3000);
      return () => clearTimeout(timeout);
    }

    const line = CODE_LINES[currentLine];
    if (currentChar <= line.length) {
      const timeout = setTimeout(
        () => {
          setLines((prev) => {
            const updated = [...prev];
            updated[currentLine] = line.slice(0, currentChar);
            return updated;
          });
          setCurrentChar((c) => c + 1);
        },
        currentChar === 0 ? 200 : 30 + Math.random() * 40,
      );
      return () => clearTimeout(timeout);
    } else {
      // Move to next line
      const timeout = setTimeout(() => {
        setCurrentLine((l) => l + 1);
        setCurrentChar(0);
      }, 100);
      return () => clearTimeout(timeout);
    }
  }, [currentLine, currentChar]);

  return (
    <div ref={containerRef} className="font-mono text-sm leading-relaxed">
      {lines.map((line, i) => (
        <div key={i} className="flex">
          <span className="select-none w-8 text-right pr-3 text-white/20 text-xs">
            {i + 1}
          </span>
          <span>
            {colorizeCode(line)}
            {i === currentLine && currentLine < CODE_LINES.length && (
              <span className="inline-block w-[2px] h-[1.1em] bg-[oklch(0.541_0.281_293)] animate-pulse align-text-bottom ml-px" />
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

function colorizeCode(code: string) {
  // Simple syntax highlighting
  return code.split(/(".*?")/).map((part, i) => {
    if (part.startsWith('"')) {
      return (
        <span key={i} className="text-[oklch(0.723_0.219_149)]">
          {part}
        </span>
      );
    }
    return part.split(/(\.\w+\(|[0-9.]+)/).map((token, j) => {
      if (token.match(/^\.\w+\(/)) {
        return (
          <span key={`${i}-${j}`}>
            <span className="text-white/40">.</span>
            <span className="text-[oklch(0.541_0.281_293)]">
              {token.slice(1, -1)}
            </span>
            <span className="text-white/40">(</span>
          </span>
        );
      }
      if (token.match(/^[0-9.]+$/)) {
        return (
          <span key={`${i}-${j}`} className="text-[oklch(0.795_0.184_86)]">
            {token}
          </span>
        );
      }
      return (
        <span key={`${i}-${j}`} className="text-white/60">
          {token}
        </span>
      );
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Floating particles background                                      */
/* ------------------------------------------------------------------ */
function FloatingParticles() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {Array.from({ length: 20 }).map((_, i) => (
        <div
          key={i}
          className="landing-particle absolute rounded-full"
          style={{
            width: `${2 + (i % 4)}px`,
            height: `${2 + (i % 4)}px`,
            left: `${(i * 17 + 5) % 100}%`,
            top: `${(i * 23 + 11) % 100}%`,
            background:
              i % 3 === 0
                ? "oklch(0.541 0.281 293 / 30%)"
                : i % 3 === 1
                  ? "oklch(0.723 0.219 149 / 20%)"
                  : "oklch(0.704 0.191 22 / 15%)",
            animationDelay: `${i * 0.7}s`,
            animationDuration: `${8 + (i % 5) * 2}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Feature card component                                             */
/* ------------------------------------------------------------------ */
function FeatureCard({
  icon: Icon,
  title,
  description,
  accentColor,
}: {
  icon: typeof Zap;
  title: string;
  description: string;
  accentColor: string;
}) {
  return (
    <div className="group relative rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 backdrop-blur-sm transition-all duration-300 hover:border-white/[0.12] hover:bg-white/[0.04]">
      <div
        className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors duration-300"
        style={{
          borderColor: `${accentColor}20`,
          background: `${accentColor}10`,
        }}
      >
        <Icon
          className="h-5 w-5 transition-transform duration-300 group-hover:scale-110"
          style={{ color: accentColor }}
        />
      </div>
      <h3 className="mb-2 text-lg font-semibold text-white">{title}</h3>
      <p className="text-sm leading-relaxed text-white/45">{description}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Stat pill component                                                */
/* ------------------------------------------------------------------ */
function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-6 py-4 backdrop-blur-sm">
      <span className="text-2xl font-bold text-white">{value}</span>
      <span className="text-xs text-white/40 uppercase tracking-wider">
        {label}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Landing Page                                                  */
/* ------------------------------------------------------------------ */
export function LandingPage() {
  useDocumentTitle("StrudelHub — Code Music. Share the Stage.");
  const { user } = useAuth();
  const navigate = useNavigate();
  const [creatingPublic, setCreatingPublic] = useState(false);
  const [featuredPieces, setFeaturedPieces] = useState<PieceSummary[]>([]);

  useEffect(() => {
    getFeaturedPieces().then(setFeaturedPieces).catch(() => {});
  }, []);

  const handleTryItOut = useCallback(async () => {
    setCreatingPublic(true);
    try {
      const { id } = await createSession();
      navigate(`/sessions/${id}`, { state: { fromApp: true } });
    } catch {
      // ignore
    } finally {
      setCreatingPublic(false);
    }
  }, [navigate]);

  return (
    <PublicLayout>
      <FloatingParticles />

      {/* ============================================================ */}
      {/*  HERO                                                         */}
      {/* ============================================================ */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-12 sm:px-10 sm:pt-20 lg:pt-28">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left — Copy */}
          <div className="text-center lg:text-left">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-4 py-1.5 text-xs font-medium text-white/50 backdrop-blur-sm">
              <Radio className="h-3.5 w-3.5 text-[oklch(0.723_0.219_149)]" />
              Live Coding Community
            </div>

            <h1 className="mb-6 text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Code music.
              <br className="hidden lg:block" />
              <span className="lg:hidden"> </span>
              <span className="landing-text-gradient">Share the stage.</span>
            </h1>

            <p className="mx-auto mb-8 max-w-lg text-base leading-relaxed text-white/45 sm:text-lg lg:mx-0">
              Create Strudel patterns with AI, code live in your browser, and
              share your music with the community — no installs, no setup.
            </p>

            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
              {!user ? (
                <>
                  <button
                    onClick={handleTryItOut}
                    disabled={creatingPublic}
                    className="glow-primary glow-primary-hover group inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[oklch(0.541_0.281_293)] px-7 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:brightness-110 disabled:opacity-60"
                  >
                    <Play className="h-4 w-4" />
                    {creatingPublic ? "Creating..." : "Try It Out"}
                  </button>
                  <Link
                    to="/register"
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-7 py-3.5 text-sm font-medium text-white/60 backdrop-blur-sm transition-all duration-200 hover:border-white/[0.15] hover:text-white"
                  >
                    Create Account
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </>
              ) : (
                <Link
                  to="/sessions"
                  className="glow-primary glow-primary-hover group inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[oklch(0.541_0.281_293)] px-7 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:brightness-110"
                >
                  Start Creating
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              )}
            </div>

            {/* Trust badges */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-6 lg:justify-start">
              <StatPill label="Latency" value="<50ms" />
              <StatPill label="Setup" value="0" />
              <StatPill label="Browser" value="100%" />
            </div>
          </div>

          {/* Right — Code preview */}
          <div className="relative mx-auto w-full max-w-lg lg:mx-0">
            {/* Code editor mockup */}
            <div className="glow-primary rounded-2xl border border-white/[0.08] bg-[oklch(0.10_0.015_280)] p-1 backdrop-blur-sm">
              {/* Title bar */}
              <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
                <div className="flex gap-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
                  <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
                  <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
                </div>
                <div className="flex-1 text-center">
                  <span className="text-xs text-white/25 font-mono">
                    session — ai-jazz-improv.strudel
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-2 w-2 rounded-full bg-[oklch(0.723_0.219_149)] animate-pulse" />
                  <span className="text-[10px] text-[oklch(0.723_0.219_149)] font-medium uppercase tracking-wider">
                    Live
                  </span>
                </div>
              </div>

              {/* Code area */}
              <div className="min-h-[260px] p-4">
                <TypewriterCode />
              </div>

              {/* Waveform footer */}
              <div className="border-t border-white/[0.06] px-4 py-3">
                <HeroWaveform />
              </div>
            </div>

            {/* Floating badge — SSE connection */}
            <div
              className="absolute -right-3 top-12 rounded-xl border border-white/[0.08] bg-[oklch(0.14_0.02_280)] px-3.5 py-2 text-xs backdrop-blur-md sm:-right-6"
              style={{
                boxShadow: "0 8px 32px oklch(0 0 0 / 40%)",
              }}
            >
              <div className="flex items-center gap-2">
                <Zap className="h-3.5 w-3.5 text-[oklch(0.795_0.184_86)]" />
                <span className="text-white/50">SSE Connected</span>
              </div>
            </div>

            {/* Floating badge — Agent */}
            <div
              className="absolute -left-3 bottom-20 rounded-xl border border-white/[0.08] bg-[oklch(0.14_0.02_280)] px-3.5 py-2 text-xs backdrop-blur-md sm:-left-6"
              style={{
                boxShadow: "0 8px 32px oklch(0 0 0 / 40%)",
              }}
            >
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-[oklch(0.541_0.281_293)]" />
                <span className="text-white/50">AI Agent pushing code...</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/*  HOW IT WORKS                                                 */}
      {/* ============================================================ */}
      <section className="relative z-10 mx-auto max-w-5xl px-6 py-20 sm:px-10">
        <div className="mb-14 text-center">
          <h2 className="mb-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            How it works
          </h2>
          <p className="mx-auto max-w-md text-base text-white/40">
            From idea to audience in three steps
          </p>
        </div>

        <div className="grid gap-8 sm:grid-cols-3">
          {[
            {
              step: "01",
              title: "Create a Session",
              desc: "Spin up a new live-coding session with a single API call or from the dashboard.",
              icon: Layers,
              color: "oklch(0.541 0.281 293)",
            },
            {
              step: "02",
              title: "AI Writes Code",
              desc: "Your AI agent pushes Strudel patterns via REST API. Code streams to your browser in real time via SSE.",
              icon: Terminal,
              color: "oklch(0.723 0.219 149)",
            },
            {
              step: "03",
              title: "Share & Discover",
              desc: "Publish your creations to the community, explore what others are making, and build on each other's work.",
              icon: Play,
              color: "oklch(0.795 0.184 86)",
            },
          ].map((item) => (
            <div key={item.step} className="relative text-center">
              <div
                className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border"
                style={{
                  borderColor: `${item.color}20`,
                  background: `${item.color}08`,
                }}
              >
                <item.icon className="h-6 w-6" style={{ color: item.color }} />
              </div>
              <div className="mb-2 text-xs font-bold uppercase tracking-widest text-white/20">
                Step {item.step}
              </div>
              <h3 className="mb-2 text-lg font-semibold text-white">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed text-white/40">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================ */}
      {/*  FEATURES GRID                                                */}
      {/* ============================================================ */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-20 sm:px-10">
        <div className="mb-14 text-center">
          <h2 className="mb-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Everything you need
          </h2>
          <p className="mx-auto max-w-md text-base text-white/40">
            Everything to create, perform, and share live-coded music
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard
            icon={Zap}
            title="Real-Time SSE"
            description="Code changes stream instantly via Server-Sent Events. See every keystroke the AI makes as it happens."
            accentColor="oklch(0.723 0.219 149)"
          />
          <FeatureCard
            icon={Code}
            title="Browser Audio"
            description="No installs needed. Strudel plays directly in your browser using Web Audio API and the Strudel editor."
            accentColor="oklch(0.541 0.281 293)"
          />
          <FeatureCard
            icon={History}
            title="Version History"
            description="Every code change is versioned automatically. Browse, compare, and revert to any point in your session."
            accentColor="oklch(0.795 0.184 86)"
          />
          <FeatureCard
            icon={Mic}
            title="Audio Recording"
            description="Record your sessions as MP3 directly in the browser. No external software required."
            accentColor="oklch(0.704 0.191 22)"
          />
          <FeatureCard
            icon={FileMusic}
            title="MusicXML Import"
            description="Convert sheet music to Strudel patterns. Import .musicxml or .mxl files and start live-coding from notation."
            accentColor="oklch(0.723 0.219 149)"
          />
          <FeatureCard
            icon={Key}
            title="API Keys"
            description="Generate per-user API keys for programmatic access. Connect your own AI agents and scripts."
            accentColor="oklch(0.541 0.281 293)"
          />
          <FeatureCard
            icon={Layers}
            title="Session Management"
            description="Create, search, and organize multiple coding sessions. Each session is a self-contained workspace."
            accentColor="oklch(0.795 0.184 86)"
          />
          <FeatureCard
            icon={Radio}
            title="Live Collaboration"
            description="Multiple browser windows stay perfectly in sync. Share a session and code together in real time."
            accentColor="oklch(0.704 0.191 22)"
          />
        </div>
      </section>

      {/* ============================================================ */}
      {/*  FEATURED PIECES                                              */}
      {/* ============================================================ */}
      {featuredPieces.length > 0 && (
        <section className="relative z-10 mx-auto max-w-6xl px-6 py-20 sm:px-10">
          <div className="mb-14 text-center">
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Featured pieces
            </h2>
            <p className="mx-auto max-w-md text-base text-white/40">
              Listen to what the community is creating
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredPieces.slice(0, 3).map((piece) => (
              <PieceCard key={piece.id} piece={piece} />
            ))}
          </div>

          <div className="mt-8 text-center">
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 text-sm font-medium text-[oklch(0.541_0.281_293)] hover:text-[oklch(0.541_0.281_293_/_80%)] transition-colors"
            >
              Browse all pieces
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      {/* ============================================================ */}
      {/*  CODE SHOWCASE / API PREVIEW                                  */}
      {/* ============================================================ */}
      <section className="relative z-10 mx-auto max-w-5xl px-6 py-20 sm:px-10">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Simple API.{" "}
              <span className="text-[oklch(0.723_0.219_149)]">
                Powerful results.
              </span>
            </h2>
            <p className="mb-8 text-base leading-relaxed text-white/45">
              Push code, control playback, and manage sessions with a clean REST
              API. Perfect for AI agents, scripts, and custom integrations.
            </p>

            <div className="space-y-4">
              {[
                "POST /api/sessions — Create a session",
                "POST /api/sessions/:id/code — Push code",
                "POST /api/sessions/:id/play — Start playback",
                "GET  /api/sessions/:id/events — SSE stream",
              ].map((line) => (
                <div
                  key={line}
                  className="flex items-center gap-3 text-sm font-mono"
                >
                  <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 text-[oklch(0.541_0.281_293)]" />
                  <span className="text-white/50">{line}</span>
                </div>
              ))}
            </div>
          </div>

          {/* API call mockup */}
          <div className="rounded-2xl border border-white/[0.08] bg-[oklch(0.10_0.015_280)] p-1">
            <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
              <Terminal className="h-3.5 w-3.5 text-white/25" />
              <span className="text-xs text-white/25 font-mono">
                terminal
              </span>
            </div>
            <div className="p-4 font-mono text-sm leading-relaxed">
              <div className="text-white/30">
                <span className="text-[oklch(0.723_0.219_149)]">$</span> curl
                -X POST /api/sessions/abc/code \
              </div>
              <div className="pl-4 text-white/30">
                -H{" "}
                <span className="text-[oklch(0.795_0.184_86)]">
                  "Authorization: Bearer sk_..."
                </span>{" "}
                \
              </div>
              <div className="pl-4 text-white/30">
                -d{" "}
                <span className="text-[oklch(0.723_0.219_149)]">
                  {`'{"code": "note(\\"c3 e3 g3\\").s(\\"piano\\")"}'`}
                </span>
              </div>
              <div className="mt-3 border-t border-white/[0.04] pt-3">
                <span className="text-[oklch(0.723_0.219_149)]">
                  {"{"} "version": 42, "status": "ok" {"}"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/*  CTA SECTION                                                  */}
      {/* ============================================================ */}
      <section className="relative z-10 mx-auto max-w-3xl px-6 py-24 text-center sm:px-10">
        <div className="mx-auto mb-8">
          <HeroWaveform />
        </div>
        <h2 className="mb-4 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
          Ready to share your stage?
        </h2>
        <p className="mx-auto mb-8 max-w-md text-base text-white/40">
          Join the community and start creating, sharing, and discovering
          live-coded music.
        </p>
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to={user ? "/sessions" : "/register"}
            className="glow-primary glow-primary-hover group inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[oklch(0.541_0.281_293)] px-8 py-4 text-base font-semibold text-white transition-all duration-200 hover:brightness-110"
          >
            {user ? "Start Creating" : "Get Started Free"}
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>

    </PublicLayout>
  );
}
