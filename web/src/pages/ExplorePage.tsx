import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { getInitialData } from "@/lib/initial-data";
import {
  listPieces,
  getPopularTags,
  getPiece,
  incrementPlayCount,
  type PieceSummary,
} from "@/lib/api";

interface ExploreInitialData {
  pieces: PieceSummary[];
  total: number;
  page: number;
  tags: { tag: string; count: number }[];
}
import { PieceCard, PieceCardSkeleton } from "@/components/explore/PieceCard";
import { TagPill } from "@/components/explore/TagPill";
import { StrudelEditor } from "@/components/strudel-editor/StrudelEditor";
import type { StrudelEditorHandle } from "@/components/strudel-editor/StrudelEditor";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { Music, Search, Square, Volume2, ChevronDown } from "lucide-react";

const PAGE_SIZE = 18;

export function ExplorePage() {
  useDocumentTitle("Explore | StrudelHub");
  const { user } = useAuth();
  // Defer auth-conditional rendering until hydration; SSR HTML always has
  // user=null, so a logged-in client would mismatch on the nav buttons.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const authedUser = mounted ? user : null;

  // SSG-injected first-page data — used for the initial render to skip the
  // first /explore + /explore/tags fetch. Only valid for the default sort
  // (recent) with no tags or query, on page 1.
  const initial = getInitialData<ExploreInitialData>();

  const [pieces, setPieces] = useState<PieceSummary[]>(initial?.pieces ?? []);
  const [total, setTotal] = useState(initial?.total ?? 0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(!initial);

  const [sort, setSort] = useState<"recent" | "liked" | "played">("recent");
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const [tags, setTags] = useState<{ tag: string; count: number }[]>(
    initial?.tags ?? [],
  );

  // Skip the first piece-list fetch when SSG injected matching data
  const skipInitialFetchRef = useRef(initial !== null);

  // Inline playback state
  const editorRef = useRef<StrudelEditorHandle>(null);
  const [playingPieceId, setPlayingPieceId] = useState<string | null>(null);
  const [playingPieceTitle, setPlayingPieceTitle] = useState<string>("");
  const [loadingPieceId, setLoadingPieceId] = useState<string | null>(null);

  const handlePlayPiece = useCallback(
    async (pieceId: string) => {
      if (playingPieceId) {
        editorRef.current?.stop();
        setPlayingPieceId(null);
      }
      setLoadingPieceId(pieceId);
      try {
        const detail = await getPiece(pieceId);
        if (!editorRef.current) return;
        editorRef.current.setCode(detail.code);
        editorRef.current.evaluate();
        setPlayingPieceId(pieceId);
        setPlayingPieceTitle(detail.title);
        incrementPlayCount(pieceId);
      } catch {
        // ignore
      } finally {
        setLoadingPieceId(null);
      }
    },
    [playingPieceId],
  );

  const handleStopPiece = useCallback(() => {
    editorRef.current?.stop();
    setPlayingPieceId(null);
    setPlayingPieceTitle("");
  }, []);

  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Debounce search
  useEffect(() => {
    debounceRef.current = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [query]);

  // Reset page and stop playback on filter change
  useEffect(() => {
    setPage(1);
    if (playingPieceId) {
      editorRef.current?.stop();
      setPlayingPieceId(null);
      setPlayingPieceTitle("");
    }
  }, [sort, activeTags, debouncedQuery]);

  // Load tags once (skip if SSG already provided them)
  useEffect(() => {
    if (initial?.tags?.length) return;
    getPopularTags().then(setTags).catch(() => {});
  }, []);

  // Fetch pieces
  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    let cancelled = false;
    setLoading(true);
    listPieces({
      sort,
      tags: activeTags.length > 0 ? activeTags : undefined,
      q: debouncedQuery || undefined,
      page,
      limit: PAGE_SIZE,
    })
      .then((data) => {
        if (!cancelled) {
          setPieces(data.pieces);
          setTotal(data.total);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sort, activeTags, debouncedQuery, page]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const handleTagClick = useCallback(
    (tag: string) => {
      setActiveTags((prev) =>
        prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
      );
    },
    [],
  );

  return (
    <div className="landing-gradient relative min-h-dvh">
      {/* Ambient glow orbs */}
      <div
        className="pointer-events-none absolute -left-40 top-20 h-[500px] w-[500px] rounded-full opacity-[0.08] blur-[140px]"
        style={{ background: "oklch(0.541 0.281 293)" }}
      />
      <div
        className="pointer-events-none absolute -right-40 top-[50%] h-[400px] w-[400px] rounded-full opacity-[0.05] blur-[120px]"
        style={{ background: "oklch(0.723 0.219 149)" }}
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
          {!authedUser ? (
            <>
              <Link
                to="/login"
                className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-white/60 transition-colors duration-200 hover:text-white sm:px-4"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="glow-primary-hover cursor-pointer rounded-lg bg-[oklch(0.541_0.281_293)] px-3 py-2 text-sm font-semibold text-white transition-all duration-200 hover:brightness-110 sm:px-4"
              >
                Get Started
              </Link>
            </>
          ) : (
            <Link
              to="/sessions"
              className="glow-primary-hover cursor-pointer rounded-lg bg-[oklch(0.541_0.281_293)] px-3 py-2 text-sm font-semibold text-white transition-all duration-200 hover:brightness-110 sm:px-4"
            >
              My Sessions
            </Link>
          )}
        </div>
      </nav>

      {/* Header */}
      <div className="relative z-10 mx-auto max-w-6xl px-6 pt-8 pb-6 sm:px-10">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl mb-2">
          Explore
        </h1>
        <p className="text-base text-white/40 mb-8">
          Discover and listen to pieces created by the community
        </p>

        {/* Search + Sort */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/25" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title or description..."
              className="w-full rounded-xl border bg-[oklch(1_0_0_/_5%)] pl-10 pr-4 py-2.5 text-sm text-white placeholder-white/25 outline-none transition-all duration-200 focus:border-[oklch(0.541_0.281_293_/_40%)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_20%)] focus:bg-[oklch(1_0_0_/_7%)]"
              style={{ borderColor: "oklch(1 0 0 / 10%)" }}
            />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex items-center gap-2 rounded-xl border border-white/[0.10] bg-[oklch(1_0_0_/_5%)] px-4 py-2.5 text-sm text-white/80 outline-none transition-all duration-200 hover:bg-[oklch(1_0_0_/_7%)] hover:border-white/[0.15] focus:border-[oklch(0.541_0.281_293_/_40%)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_20%)] cursor-pointer shrink-0"
            >
              {{ recent: "Most recent", liked: "Most liked", played: "Most played" }[sort]}
              <ChevronDown className="h-3.5 w-3.5 text-white/30" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-[160px] border-white/[0.10] bg-[oklch(0.13_0.015_280_/_95%)] backdrop-blur-xl text-white/80 shadow-[0_8px_32px_oklch(0_0_0_/_40%)]"
            >
              <DropdownMenuRadioGroup
                value={sort}
                onValueChange={(v) => setSort(v as typeof sort)}
              >
                <DropdownMenuRadioItem value="recent" className="text-white/70 focus:bg-white/[0.08] focus:text-white data-[state=checked]:text-white">Most recent</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="liked" className="text-white/70 focus:bg-white/[0.08] focus:text-white data-[state=checked]:text-white">Most liked</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="played" className="text-white/70 focus:bg-white/[0.08] focus:text-white data-[state=checked]:text-white">Most played</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {tags.map((t) => (
              <TagPill
                key={t.tag}
                tag={t.tag}
                active={activeTags.includes(t.tag)}
                onClick={() => handleTagClick(t.tag)}
                size="md"
              />
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
      <div className="relative z-10 mx-auto max-w-6xl px-6 pb-20 sm:px-10">
        {/* Result count */}
        {!loading && pieces.length > 0 && (
          <p className="text-xs text-white/25 mb-4">
            {total} {total === 1 ? "piece" : "pieces"}
            {activeTags.length > 0 && ` tagged ${activeTags.join(" + ")}`}
            {debouncedQuery && ` matching "${debouncedQuery}"`}
          </p>
        )}

        {loading && pieces.length === 0 ? (
          /* Skeleton loading grid */
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <PieceCardSkeleton key={i} />
            ))}
          </div>
        ) : pieces.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div
              className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border"
              style={{
                borderColor: "oklch(0.541 0.281 293 / 15%)",
                background: "oklch(0.541 0.281 293 / 6%)",
              }}
            >
              <Music className="h-7 w-7 text-[oklch(0.541_0.281_293_/_50%)]" />
            </div>
            <p className="text-white/40 text-sm mb-2 font-medium">
              {debouncedQuery || activeTags.length > 0
                ? "No pieces found"
                : "No pieces published yet"}
            </p>
            <p className="text-white/20 text-xs max-w-xs">
              {debouncedQuery || activeTags.length > 0
                ? "Try adjusting your search or clearing filters."
                : "Be the first to publish a piece from your session!"}
            </p>
            {(debouncedQuery || activeTags.length > 0) && (
              <button
                onClick={() => {
                  setQuery("");
                  setActiveTags([]);
                }}
                className="mt-4 cursor-pointer text-xs font-medium text-[oklch(0.541_0.281_293)] hover:text-[oklch(0.541_0.281_293_/_70%)] transition-colors"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pieces.map((p) => (
                <PieceCard
                  key={p.id}
                  piece={p}
                  isPlaying={playingPieceId === p.id}
                  isLoading={loadingPieceId === p.id}
                  onPlay={handlePlayPiece}
                  onStop={handleStopPiece}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center gap-2 mt-10">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => {
                    if (totalPages <= 7) return true;
                    if (p === 1 || p === totalPages) return true;
                    return Math.abs(p - page) <= 1;
                  })
                  .reduce<(number | "ellipsis")[]>((acc, p, i, arr) => {
                    if (i > 0 && p - (arr[i - 1] as number) > 1)
                      acc.push("ellipsis");
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((p, i) =>
                    p === "ellipsis" ? (
                      <span
                        key={`e${i}`}
                        className="px-2 py-1.5 text-sm text-white/20"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-200 ${
                          page === p
                            ? "bg-[oklch(0.541_0.281_293_/_20%)] text-[oklch(0.541_0.281_293)] border border-[oklch(0.541_0.281_293_/_30%)]"
                            : "text-white/40 hover:text-white/60 hover:bg-white/[0.05]"
                        }`}
                      >
                        {p}
                      </button>
                    ),
                  )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Now Playing mini-bar */}
      {playingPieceId && (
        <div
          className="fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-xl"
          style={{
            background: "oklch(0.12 0.02 280 / 95%)",
            borderColor: "oklch(0.723 0.219 149 / 15%)",
          }}
        >
          <div className="mx-auto max-w-6xl flex items-center justify-between px-6 py-3 sm:px-10">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-1.5">
                <div className="now-playing-bars flex items-end gap-[2px] h-3.5">
                  <span
                    className="w-[3px] rounded-full"
                    style={{
                      background: "oklch(0.723 0.219 149)",
                      animation: "now-playing-bar 0.6s ease-in-out infinite alternate",
                    }}
                  />
                  <span
                    className="w-[3px] rounded-full"
                    style={{
                      background: "oklch(0.723 0.219 149)",
                      animation: "now-playing-bar 0.6s ease-in-out 0.2s infinite alternate",
                    }}
                  />
                  <span
                    className="w-[3px] rounded-full"
                    style={{
                      background: "oklch(0.723 0.219 149)",
                      animation: "now-playing-bar 0.6s ease-in-out 0.4s infinite alternate",
                    }}
                  />
                </div>
                <Volume2 className="h-3.5 w-3.5 text-[oklch(0.723_0.219_149)]" />
              </div>
              <span className="text-sm text-white/70 truncate font-medium">
                {playingPieceTitle}
              </span>
            </div>
            <button
              onClick={handleStopPiece}
              className="cursor-pointer flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[oklch(0.704_0.191_22)] bg-[oklch(0.704_0.191_22_/_10%)] border border-[oklch(0.704_0.191_22_/_20%)] hover:bg-[oklch(0.704_0.191_22_/_20%)] transition-all duration-200"
            >
              <Square className="h-3 w-3" />
              Stop
            </button>
          </div>
        </div>
      )}

      {/* Hidden strudel editor for inline playback */}
      <div className="fixed -left-[9999px] w-0 h-0 overflow-hidden" aria-hidden>
        <StrudelEditor
          ref={editorRef}
          code=""
          isPlaying={false}
        />
      </div>

      {/* Inline keyframes for now-playing bars */}
      <style>{`
        @keyframes now-playing-bar {
          0% { height: 3px; }
          100% { height: 14px; }
        }
      `}</style>
    </div>
  );
}
