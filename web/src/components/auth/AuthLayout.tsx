import type { ReactNode } from "react";
import { Link } from "react-router";
import { Music, Zap, Users } from "lucide-react";

function WaveformVisualizer() {
  const bars = 24;
  const durations = [
    1.2, 0.9, 1.5, 0.8, 1.1, 1.4, 0.7, 1.3, 1.0, 0.85, 1.25, 0.95,
    1.35, 0.75, 1.15, 1.45, 0.65, 1.05, 0.9, 1.2, 0.8, 1.3, 1.1, 0.7,
  ];
  const delays = [
    0, 0.15, 0.3, 0.1, 0.45, 0.2, 0.55, 0.05, 0.35, 0.25, 0.4, 0.5,
    0.12, 0.42, 0.28, 0.08, 0.52, 0.18, 0.38, 0.32, 0.22, 0.48, 0.02, 0.58,
  ];
  const heights = [
    30, 55, 75, 45, 85, 35, 65, 90, 40, 70, 50, 80,
    60, 38, 72, 48, 88, 42, 58, 78, 32, 68, 52, 82,
  ];

  return (
    <div className="flex items-end justify-center gap-[3px] h-16 opacity-60">
      {Array.from({ length: bars }).map((_, i) => (
        <div
          key={i}
          className="waveform-bar w-[3px] rounded-full bg-gradient-to-t from-[oklch(0.541_0.281_293)] to-[oklch(0.723_0.219_149)]"
          style={{
            height: `${heights[i]}%`,
            animationName: `waveform-${(i % 3) + 1}`,
            animationDuration: `${durations[i]}s`,
            animationDelay: `${delays[i]}s`,
          }}
        />
      ))}
    </div>
  );
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="landing-gradient flex min-h-dvh relative overflow-hidden">
      {/* Ambient glow orbs */}
      <div
        className="absolute top-1/4 -left-32 w-[500px] h-[500px] rounded-full blur-[140px] opacity-15"
        style={{ background: "oklch(0.541 0.281 293)" }}
      />
      <div
        className="absolute bottom-1/4 -right-32 w-96 h-96 rounded-full blur-[120px] opacity-12"
        style={{ background: "oklch(0.723 0.219 149)" }}
      />
      <div
        className="absolute top-2/3 left-1/3 w-64 h-64 rounded-full blur-[100px] opacity-8"
        style={{ background: "oklch(0.704 0.191 22)" }}
      />

      {/* Left side — Brand / Info */}
      <div className="relative z-10 hidden lg:flex flex-1 flex-col items-center justify-center px-12">
        <div className="text-center space-y-10 max-w-md">
          {/* Logo / Brand */}
          <Link to="/" className="space-y-6 block">
            <img src="/logo.webp" alt="StrudelHub" className="w-18 h-18 mb-2 mx-auto" />

            <div className="space-y-3">
              <h1 className="text-5xl font-bold tracking-tight text-white">
                Strudel<span className="text-[oklch(0.541_0.281_293)]">Hub</span>
              </h1>
              <p className="text-lg text-white/40 max-w-sm mx-auto leading-relaxed">
                Code music. Share the stage.
              </p>
            </div>
          </Link>

          {/* Waveform Visualizer */}
          <WaveformVisualizer />

          {/* Feature pills */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <div
              className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm text-white/50 backdrop-blur-sm"
              style={{
                borderColor: "oklch(1 0 0 / 8%)",
                background: "oklch(1 0 0 / 4%)",
              }}
            >
              <Zap className="h-3.5 w-3.5 text-[oklch(0.723_0.219_149)]" />
              Live sync
            </div>
            <div
              className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm text-white/50 backdrop-blur-sm"
              style={{
                borderColor: "oklch(1 0 0 / 8%)",
                background: "oklch(1 0 0 / 4%)",
              }}
            >
              <Users className="h-3.5 w-3.5 text-[oklch(0.541_0.281_293)]" />
              Collaborative
            </div>
            <div
              className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm text-white/50 backdrop-blur-sm"
              style={{
                borderColor: "oklch(1 0 0 / 8%)",
                background: "oklch(1 0 0 / 4%)",
              }}
            >
              <Music className="h-3.5 w-3.5 text-[oklch(0.704_0.191_22)]" />
              Browser audio
            </div>
          </div>
        </div>
      </div>

      {/* Right side — Form panel (white background) */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center bg-white px-6">
        <div className="w-full max-w-sm space-y-8">
          {/* Mobile-only brand mark */}
          <Link to="/" className="lg:hidden block text-center space-y-4 mb-4">
            <img src="/logo.webp" alt="StrudelHub" className="w-14 h-14" />
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">
              Strudel<span className="text-[oklch(0.541_0.281_293)]">Hub</span>
            </h1>
          </Link>

          {children}
        </div>
      </div>
    </div>
  );
}
