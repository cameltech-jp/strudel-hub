import { NavLink, Outlet, useNavigate } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { UserAvatarDisplay } from "@/components/ui/user-avatar";
import { Key, LayoutGrid, User, LogOut, ChevronsUpDown, Compass } from "lucide-react";
import { Link } from "react-router";
import { useCallback, useState } from "react";

const navItems = [
  { to: "/sessions", icon: LayoutGrid, label: "Sessions" },
  { to: "/api-keys", icon: Key, label: "API Keys" },
];

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = useCallback(async () => {
    await logout();
    navigate("/login");
  }, [logout, navigate]);

  return (
    <div className="flex h-dvh bg-[oklch(0.10_0.015_280)]">
      {/* Sidebar */}
      <aside className="flex w-56 flex-col border-r border-[oklch(1_0_0_/_6%)]">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-5 py-5">
          <img src="/logo.webp" alt="StrudelHub" className="w-8 h-8 rounded-lg" />
          <span className="text-sm font-semibold tracking-tight text-white/90">
            StrudelHub
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-1">
          <Link
            to="/explore"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-white/45 hover:text-white/70 hover:bg-[oklch(1_0_0_/_4%)] transition-colors"
          >
            <Compass className="h-4 w-4" />
            Explore
          </Link>
          <div className="!my-2 border-t border-[oklch(1_0_0_/_6%)]" />
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[oklch(0.541_0.281_293_/_12%)] text-[oklch(0.541_0.281_293)] shadow-[0_0_8px_oklch(0.541_0.281_293_/_8%)]"
                    : "text-white/45 hover:text-white/70 hover:bg-[oklch(1_0_0_/_4%)]"
                }`
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User footer */}
        <div className="relative border-t border-[oklch(1_0_0_/_6%)] px-3 py-2.5">
          <Button
            variant="ghost"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 h-auto text-xs text-white/35 hover:text-white/60 hover:bg-[oklch(1_0_0_/_4%)]"
          >
            <UserAvatarDisplay
              avatar={user?.avatar}
              username={user?.username}
              size="md"
            />
            <span className="truncate flex-1 text-left">{user?.username ?? user?.email}</span>
            <ChevronsUpDown className="h-3 w-3 shrink-0 opacity-50" />
          </Button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
              />
              <div
                className="absolute left-3 right-3 bottom-full mb-1 z-20 rounded-lg border py-1 shadow-lg"
                style={{
                  background: "oklch(0.15 0.015 280)",
                  borderColor: "oklch(1 0 0 / 10%)",
                }}
              >
                <Button
                  variant="ghost"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate("/account");
                  }}
                  className="flex w-full items-center justify-start gap-2.5 rounded-none px-3 py-2 h-auto text-sm text-white/60 hover:text-white/90 hover:bg-[oklch(1_0_0_/_5%)]"
                >
                  <User className="h-3.5 w-3.5" />
                  Account
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setMenuOpen(false);
                    handleLogout();
                  }}
                  className="flex w-full items-center justify-start gap-2.5 rounded-none px-3 py-2 h-auto text-sm text-white/60 hover:text-white/90 hover:bg-[oklch(1_0_0_/_5%)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </Button>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
