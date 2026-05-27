import { Link, Outlet, useLocation } from "react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Rocket, Terminal, Server, Bot, FileMusic, Music } from "lucide-react";

const SECTIONS = [
  { path: "/docs/getting-started", label: "Getting Started", icon: Rocket },
  { path: "/docs/claude-skill", label: "Connect with Claude", icon: Bot },
  { path: "/docs/musicxml-import", label: "MusicXML Import", icon: FileMusic },
  { path: "/docs/api-usage", label: "How to Use the API", icon: Terminal },
  { path: "/docs/api-reference", label: "API Reference", icon: Server },
  { path: "/docs/strudel-basics", label: "Strudel Basics", icon: Music },
];

export function DocsLayout() {
  const { pathname } = useLocation();

  return (
    <PublicLayout>
      <main className="relative z-10 mx-auto flex max-w-6xl gap-10 px-6 pb-20 pt-8 sm:px-10">
        {/* ── Sidebar (desktop) ── */}
        <aside className="hidden lg:block w-56 shrink-0">
          <nav className="sticky top-8 space-y-1">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-white/25">
              Documentation
            </p>
            {SECTIONS.map(({ path, label, icon: Icon }) => (
              <Link
                key={path}
                to={path}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${
                  pathname === path
                    ? "bg-white/[0.06] font-medium text-white"
                    : "text-white/40 hover:text-white/70"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </Link>
            ))}
          </nav>
        </aside>

        {/* ── Page content ── */}
        <div className="min-w-0 flex-1">
          {/* Mobile nav */}
          <div className="mb-8 flex flex-wrap gap-2 lg:hidden">
            {SECTIONS.map(({ path, label, icon: Icon }) => (
              <Link
                key={path}
                to={path}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  pathname === path
                    ? "border-white/[0.15] bg-white/[0.06] text-white"
                    : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:text-white/80"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </Link>
            ))}
          </div>

          <div className="text-[15px] leading-relaxed text-white/60">
            <Outlet />
          </div>
        </div>
      </main>
    </PublicLayout>
  );
}
