import { Link } from "react-router";
import { Home, ArrowLeft } from "lucide-react";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("Page Not Found | StrudelHub");
  return (
    <div className="landing-gradient relative flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/3 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.08] blur-[140px]"
        style={{ background: "oklch(0.541 0.281 293)" }}
      />

      <div className="relative z-10 max-w-md">
        {/* Logo */}
        <Link to="/" className="mb-8 inline-flex items-center gap-2">
          <img src="/logo.webp" alt="StrudelHub" className="h-10 w-10 rounded-xl" />
          <span className="text-lg font-semibold text-white/60">
            StrudelHub
          </span>
        </Link>

        {/* 404 */}
        <h1
          className="mb-2 text-8xl font-bold tracking-tighter"
          style={{
            background:
              "linear-gradient(135deg, oklch(0.541 0.281 293), oklch(0.723 0.219 149))",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          404
        </h1>
        <h2 className="mb-3 text-2xl font-semibold text-white/80">
          Page not found
        </h2>
        <p className="mb-8 text-base text-white/40">
          The page you're looking for doesn't exist or has been moved.
        </p>

        {/* Actions */}
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to="/"
            className="glow-primary glow-primary-hover group inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[oklch(0.541_0.281_293)] px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:brightness-110"
          >
            <Home className="h-4 w-4" />
            Back to Home
          </Link>
          <button
            onClick={() => window.history.back()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 px-6 py-3 text-sm font-medium text-white/60 transition-colors hover:border-white/20 hover:text-white/80"
          >
            <ArrowLeft className="h-4 w-4" />
            Go Back
          </button>
        </div>
      </div>
    </div>
  );
}
