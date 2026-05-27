import { type ReactNode, useState, useEffect } from "react";
import { Link } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { Heart } from "lucide-react";

export function PublicLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  // Defer auth-conditional rendering until after hydration to avoid
  // SSG mismatch (pre-rendered HTML always has user=null).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const authedUser = mounted ? user : null;

  return (
    <div className="landing-gradient relative flex min-h-dvh flex-col overflow-x-hidden">
      {/* Ambient glow orbs */}
      <div
        className="pointer-events-none absolute -left-40 top-20 h-[600px] w-[600px] rounded-full opacity-[0.12] blur-[160px]"
        style={{ background: "oklch(0.541 0.281 293)" }}
      />
      <div
        className="pointer-events-none absolute -right-40 top-[60%] h-[500px] w-[500px] rounded-full opacity-[0.08] blur-[140px]"
        style={{ background: "oklch(0.723 0.219 149)" }}
      />
      <div
        className="pointer-events-none absolute bottom-20 left-1/3 h-[400px] w-[400px] rounded-full opacity-[0.06] blur-[120px]"
        style={{ background: "oklch(0.704 0.191 22)" }}
      />

      {/* Nav */}
      <nav className="relative z-20 flex items-center justify-between px-6 py-5 sm:px-10 lg:px-16">
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <img src="/logo.webp" alt="StrudelHub" className="h-9 w-9 rounded-lg shrink-0" />
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
            Strudel<span className="text-[oklch(0.541_0.281_293)]">Hub</span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/explore"
            className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-white/60 transition-colors duration-200 hover:text-white sm:px-4"
          >
            Explore
          </Link>
          <Link
            to="/blog"
            className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-white/60 transition-colors duration-200 hover:text-white sm:px-4"
          >
            Blog
          </Link>
          <Link
            to="/docs"
            className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-white/60 transition-colors duration-200 hover:text-white sm:px-4"
          >
            Docs
          </Link>
          {!authedUser && (
            <Link
              to="/login"
              className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-white/60 transition-colors duration-200 hover:text-white sm:px-4"
            >
              Log in
            </Link>
          )}
          <Link
            to={authedUser ? "/sessions" : "/register"}
            className="glow-primary-hover cursor-pointer rounded-lg bg-[oklch(0.541_0.281_293)] px-3 py-2 text-sm font-semibold text-white transition-all duration-200 hover:brightness-110 sm:px-4"
          >
            Get Started
          </Link>
        </div>
      </nav>

      {/* Page content */}
      <div className="flex-1">
        {children}
      </div>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.06] px-6 py-10 sm:px-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 sm:flex-row">
          <div className="flex items-center gap-3">
            <img src="/logo.webp" alt="StrudelHub" className="h-8 w-8 rounded-lg" />
            <span className="text-sm font-semibold text-white/60">
              StrudelHub
            </span>
          </div>

          <div className="flex items-center gap-6 text-sm text-white/30">
            {!authedUser && (
              <>
                <Link
                  to="/login"
                  className="cursor-pointer transition-colors hover:text-white/60"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="cursor-pointer transition-colors hover:text-white/60"
                >
                  Sign up
                </Link>
              </>
            )}
            <Link
              to="/blog"
              className="cursor-pointer transition-colors hover:text-white/60"
            >
              Blog
            </Link>
            <Link
              to="/docs"
              className="cursor-pointer transition-colors hover:text-white/60"
            >
              Docs
            </Link>
            <Link
              to="/terms"
              className="cursor-pointer transition-colors hover:text-white/60"
            >
              Terms
            </Link>
            <Link
              to="/privacy"
              className="cursor-pointer transition-colors hover:text-white/60"
            >
              Privacy
            </Link>
            <Link
              to="/about"
              className="cursor-pointer transition-colors hover:text-white/60"
            >
              About
            </Link>
            <a
              href="https://github.com/cameltech-jp/strudel-hub"
              target="_blank"
              rel="noopener noreferrer"
              className="cursor-pointer transition-colors hover:text-white/60"
            >
              Source
            </a>
          </div>

          <div className="flex items-center gap-1.5 text-sm text-white/30">
            <span>Made with</span>
            <Heart className="h-3.5 w-3.5 fill-[oklch(0.541_0.281_293)] text-[oklch(0.541_0.281_293)]" />
            <span>by Camel Tech</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
