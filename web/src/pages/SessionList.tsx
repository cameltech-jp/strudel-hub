import { useCallback, useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import {
  createSession,
  listSessions,
  deleteSession,
  type SessionSummary,
  type SessionVisibility,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { SessionRowMenu } from "@/components/session-list/SessionRowMenu";
import { SessionSettingsSheet } from "@/components/session-list/SessionSettingsSheet";
import { VisibilityBadge } from "@/components/session-view/VisibilityBadge";
import {
  Music,
  Loader2,
  Clock,
  Plus,
  ChevronLeft,
  ChevronRight,
  Search,
  Globe,
} from "lucide-react";

const PAGE_SIZE = 10;

export function SessionList() {
  useDocumentTitle("My Sessions | StrudelHub");
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [settingsSessionId, setSettingsSessionId] = useState<string | null>(null);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  // Debounce search query
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(id);
  }, [query]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setPage(1);
  }, [debouncedQuery]);

  // Fetch sessions
  useEffect(() => {
    setLoadingSessions(true);
    listSessions(
      PAGE_SIZE,
      (page - 1) * PAGE_SIZE,
      debouncedQuery || undefined,
    )
      .then((data) => {
        setSessions(data.sessions);
        setTotal(data.total);
      })
      .catch(() => {})
      .finally(() => setLoadingSessions(false));
  }, [page, debouncedQuery]);

  const handleCreate = useCallback(async () => {
    setCreating(true);
    try {
      const { id } = await createSession();
      navigate(`/sessions/${id}`, { state: { fromApp: true } });
    } catch {
      setCreating(false);
    }
  }, [navigate]);

  const handleDelete = useCallback(async (sessionId: string) => {
    setDeletingId(sessionId);
    try {
      await deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setTotal((prev) => {
        const newTotal = prev - 1;
        const newTotalPages = Math.ceil(newTotal / PAGE_SIZE);
        if (newTotalPages > 0 && page > newTotalPages) {
          setPage(newTotalPages);
        }
        return newTotal;
      });
    } catch {
      // silent
    } finally {
      setDeletingId(null);
    }
  }, [page]);

  const handleSaveSettings = useCallback(
    (id: string, name: string | null, visibility: SessionVisibility) => {
      setSessions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, name, visibility } : s)),
      );
    },
    [],
  );

  const formatRelativeTime = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  // Generate page numbers with ellipsis
  const getPageNumbers = (): (number | "ellipsis")[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "ellipsis")[] = [1];
    if (page > 3) pages.push("ellipsis");
    for (
      let i = Math.max(2, page - 1);
      i <= Math.min(totalPages - 1, page + 1);
      i++
    ) {
      pages.push(i);
    }
    if (page < totalPages - 2) pages.push("ellipsis");
    pages.push(totalPages);
    return pages;
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Sessions
          </h1>
          <p className="text-sm text-white/35 mt-1">
            Your live-coding sessions
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/25 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sessions..."
              className="rounded-lg border bg-[oklch(1_0_0_/_5%)] pl-9 pr-4 py-2 text-sm text-white placeholder-white/25 outline-none transition-colors focus:border-[oklch(0.541_0.281_293_/_40%)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_20%)] w-56"
              style={{ borderColor: "oklch(1 0 0 / 10%)" }}
            />
          </div>
          <Button
            onClick={handleCreate}
            disabled={creating}
            size="sm"
            className="glow-primary glow-primary-hover h-9 px-4 font-semibold transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Plus className="h-4 w-4" />
                New Session
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Sessions list */}
      {loadingSessions ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-[oklch(0.541_0.281_293)]" />
        </div>
      ) : sessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-white/25">
          <Music className="h-10 w-10 mb-4 opacity-40" />
          <p className="text-sm">
            {debouncedQuery
              ? `No sessions matching "${debouncedQuery}"`
              : "No sessions yet. Create your first one!"}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="w-full rounded-xl border transition-all duration-200 hover:border-[oklch(0.541_0.281_293_/_20%)] hover:bg-[oklch(1_0_0_/_4%)] group"
                style={{
                  background: "oklch(1 0 0 / 3%)",
                  borderColor: "oklch(1 0 0 / 8%)",
                }}
              >
                <div className="flex items-center p-4">
                  <div
                    className="min-w-0 flex-1 cursor-pointer"
                    onClick={() => navigate(`/sessions/${s.id}`, { state: { fromApp: true } })}
                  >
                    <span className="text-xs font-mono text-[oklch(0.541_0.281_293)] truncate block">
                      {s.name || "Untitled Session"}
                    </span>
                    <p className="text-xs text-white/30 mt-1 truncate font-mono max-w-md">
                      {s.code.split("\n")[0] || "Empty session"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-4">
                    <VisibilityBadge visibility={s.visibility} size="sm" />
                    {s.published && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[oklch(0.723_0.219_149_/_10%)] border border-[oklch(0.723_0.219_149_/_15%)] px-1.5 py-0.5 text-[10px] font-medium text-[oklch(0.723_0.219_149)]">
                        <Globe className="h-2.5 w-2.5" />
                        Published
                      </span>
                    )}
                    <div className="flex items-center gap-1 text-xs text-white/25">
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(s.updated_at)}
                    </div>
                    {deletingId === s.id ? (
                      <div className="size-7 flex items-center justify-center">
                        <Loader2 className="h-4 w-4 animate-spin text-white/25" />
                      </div>
                    ) : (
                      <SessionRowMenu
                        sessionName={s.name || "Untitled Session"}
                        onDelete={() => handleDelete(s.id)}
                        onSettings={() => setSettingsSessionId(s.id)}
                        deleting={deletingId === s.id}
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="flex items-center justify-center gap-1 mt-6">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage((p) => p - 1)}
                disabled={page === 1 || loadingSessions}
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </Button>
              {getPageNumbers().map((p, i) =>
                p === "ellipsis" ? (
                  <span
                    key={`ellipsis-${i}`}
                    className="px-2 text-xs text-white/25"
                  >
                    ...
                  </span>
                ) : (
                  <Button
                    key={p}
                    variant="ghost"
                    size="sm"
                    onClick={() => setPage(p)}
                    disabled={loadingSessions}
                    className={
                      p === page
                        ? "bg-[oklch(0.541_0.281_293_/_15%)] text-[oklch(0.541_0.281_293)]"
                        : ""
                    }
                  >
                    {p}
                  </Button>
                ),
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage((p) => p + 1)}
                disabled={page >= totalPages || loadingSessions}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </nav>
          )}
        </>
      )}

      <SessionSettingsSheet
        open={settingsSessionId !== null}
        onOpenChange={(open) => { if (!open) setSettingsSessionId(null); }}
        sessionId={settingsSessionId}
        initialName={sessions.find((s) => s.id === settingsSessionId)?.name ?? null}
        initialVisibility={sessions.find((s) => s.id === settingsSessionId)?.visibility ?? "private"}
        onSaved={handleSaveSettings}
      />
    </div>
  );
}
