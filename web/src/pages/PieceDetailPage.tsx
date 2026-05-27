import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { getInitialData } from "@/lib/initial-data";
import {
  getPiece,
  incrementPlayCount,
  createSession,
  unpublishSession,
  likePiece,
  unlikePiece,
  type PieceDetail,
} from "@/lib/api";
import { StrudelEditor } from "@/components/strudel-editor/StrudelEditor";
import type { StrudelEditorHandle } from "@/components/strudel-editor/StrudelEditor";
import { ErrorBar } from "@/components/error-bar/ErrorBar";
import { UserAvatarDisplay } from "@/components/ui/user-avatar";
import { TagPill } from "@/components/explore/TagPill";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  Play,
  Square,
  Copy,
  Check,
  ArrowLeft,
  Plus,
  Loader2,
  Clock,
  Heart,
  ExternalLink,
  EyeOff,
} from "lucide-react";

function formatRelativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function PieceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  // Defer auth-conditional rendering until hydration; SSR HTML always
  // has user=null, so a logged-in client would mismatch on the toolbar.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const authedUser = mounted ? user : null;

  // SSG-injected piece data, only used if it matches the current route id
  const initial = getInitialData<PieceDetail>();
  const initialMatch = initial && initial.id === id ? initial : null;

  const [piece, setPiece] = useState<PieceDetail | null>(initialMatch);
  useDocumentTitle(piece ? `${piece.title} | StrudelHub` : "StrudelHub");
  const [loading, setLoading] = useState(!initialMatch);
  const [notFound, setNotFound] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [strudelError, setStrudelError] = useState<string | null>(null);
  const [likeCount, setLikeCount] = useState(initialMatch?.like_count ?? 0);
  const [liked, setLiked] = useState(initialMatch?.viewer_has_liked ?? false);

  const editorRef = useRef<StrudelEditorHandle>(null);
  const playedRef = useRef(false);

  // Fetch piece (skip if SSG-injected data matches current id)
  useEffect(() => {
    if (!id) return;
    if (initialMatch && initialMatch.id === id) return;
    setLoading(true);
    getPiece(id)
      .then((data) => {
        setPiece(data);
        setLikeCount(data.like_count);
        setLiked(data.viewer_has_liked);
      })
      .catch(() => {
        setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [id]);

  // SSG data is fetched anonymously, so `viewer_has_liked` is always false.
  // When the user is (or becomes) authenticated, refresh just the per-viewer
  // fields so the like button reflects reality.
  useEffect(() => {
    if (!id || !user || !initialMatch || initialMatch.id !== id) return;
    getPiece(id)
      .then((data) => {
        setLikeCount(data.like_count);
        setLiked(data.viewer_has_liked);
      })
      .catch(() => {});
  }, [user, id]);

  const handlePlay = useCallback(() => {
    editorRef.current?.evaluate();
    setIsPlaying(true);
    // Track play count once
    if (!playedRef.current && id) {
      playedRef.current = true;
      incrementPlayCount(id);
    }
  }, [id]);

  const handleStop = useCallback(() => {
    editorRef.current?.stop();
    setIsPlaying(false);
  }, []);

  const handleCopy = useCallback(() => {
    const code = editorRef.current?.getCode() || piece?.code || "";
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [piece]);

  const handleLike = useCallback(async () => {
    if (!user || !piece) return;
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => c + (next ? 1 : -1));
    try {
      if (next) await likePiece(piece.id);
      else await unlikePiece(piece.id);
    } catch {
      setLiked(!next);
      setLikeCount((c) => c + (next ? -1 : 1));
    }
  }, [liked, user, piece]);

  const handleUseInMySession = useCallback(async () => {
    if (!piece) return;
    setCreatingSession(true);
    try {
      const { id: sessionId } = await createSession(piece.id);
      navigate(`/sessions/${sessionId}`, { state: { fromApp: true } });
    } catch {
      toast.error("Failed to create session");
    } finally {
      setCreatingSession(false);
    }
  }, [piece, navigate]);

  const handleUnpublish = useCallback(async () => {
    if (!piece) return;
    setUnpublishing(true);
    try {
      await unpublishSession(piece.session_id);
      toast.success("Piece unpublished");
      navigate(`/sessions/${piece.session_id}`, { state: { fromApp: true } });
    } catch {
      toast.error("Failed to unpublish");
    } finally {
      setUnpublishing(false);
    }
  }, [piece, navigate]);

  const isOwner = authedUser !== null && piece?.author.id === authedUser.id;

  const handleStrudelError = useCallback((message: string) => {
    setStrudelError(message);
  }, []);

  const clearStrudelError = useCallback(() => {
    setStrudelError(null);
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[oklch(0.10_0.015_280)]">
        <Loader2 className="h-6 w-6 animate-spin text-white/30" />
      </div>
    );
  }

  if (notFound || !piece) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[oklch(0.10_0.015_280)]">
        <p className="text-white/40 mb-4">Piece not found</p>
        <Link
          to="/explore"
          className="text-sm text-[oklch(0.541_0.281_293)] hover:underline"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-[oklch(0.10_0.015_280)]">
      {/* Toolbar */}
      <div className="strudel-toolbar relative flex items-center gap-1.5 px-4 py-2 backdrop-blur-md border-b border-[oklch(1_0_0_/_6%)]">
        <div className="absolute inset-0 bg-gradient-to-r from-[oklch(0.541_0.281_293_/_4%)] via-transparent to-[oklch(0.723_0.219_149_/_3%)] pointer-events-none" />

        {/* Back + title */}
        <div className="relative flex items-center gap-2.5 mr-1">
          <Link
            to="/explore"
            className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-[oklch(0.541_0.281_293_/_12%)] border border-[oklch(0.541_0.281_293_/_20%)] shadow-[0_0_12px_oklch(0.541_0.281_293_/_15%)] transition-all hover:bg-[oklch(0.541_0.281_293_/_20%)] hover:shadow-[0_0_16px_oklch(0.541_0.281_293_/_25%)]"
            title="Back to Explore"
          >
            <ArrowLeft className="w-4 h-4 text-[oklch(0.541_0.281_293)]" />
          </Link>
          <div className="flex flex-col gap-0.5">
            <span className="text-[13px] font-semibold tracking-tight text-white/90 leading-none max-w-[300px] truncate">
              {piece.title}
            </span>
            <div className="flex items-center gap-1.5">
              <UserAvatarDisplay
                avatar={piece.author.avatar}
                username={piece.author.username}
                size="sm"
              />
              <span className="text-[10px] text-white/35">
                {piece.author.username}
              </span>
              <span className={`text-[10px] flex items-center gap-0.5 ${liked ? "text-rose-400/60" : "text-white/20"}`}>
                <Heart className={`h-2.5 w-2.5 ${liked ? "fill-rose-400/60" : ""}`} />
                {likeCount}
              </span>
              <span className="text-[10px] text-white/20 flex items-center gap-0.5">
                <Play className="h-2.5 w-2.5" />
                {piece.play_count}
              </span>
              <span className="text-[10px] text-white/20 flex items-center gap-0.5">
                <Clock className="h-2.5 w-2.5" />
                {formatRelativeTime(piece.published_at)}
              </span>
            </div>
          </div>
        </div>

        <Separator orientation="vertical" className="!h-6 opacity-20" />

        {/* Play/Stop */}
        <div className="relative flex items-center gap-1 rounded-lg bg-[oklch(1_0_0_/_3%)] px-1.5 py-0.5">
          {isPlaying ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleStop}
              className="bg-[oklch(0.704_0.191_22_/_15%)] text-[oklch(0.704_0.191_22)] hover:bg-[oklch(0.704_0.191_22_/_25%)] border border-[oklch(0.704_0.191_22_/_20%)] shadow-[0_0_10px_oklch(0.704_0.191_22_/_15%)] hover:shadow-[0_0_16px_oklch(0.704_0.191_22_/_25%)] transition-all duration-200"
            >
              <Square className="h-3.5 w-3.5" />
              Stop
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handlePlay}
              className="bg-[oklch(0.723_0.219_149_/_15%)] text-[oklch(0.723_0.219_149)] hover:bg-[oklch(0.723_0.219_149_/_25%)] border border-[oklch(0.723_0.219_149_/_25%)] shadow-[0_0_10px_oklch(0.723_0.219_149_/_15%)] hover:shadow-[0_0_16px_oklch(0.723_0.219_149_/_25%)] transition-all duration-200"
            >
              <Play className="h-3.5 w-3.5" />
              Play
            </Button>
          )}
        </div>

        {/* Copy */}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleCopy}
          disabled={copied}
          className="relative transition-all duration-200"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[oklch(0.723_0.219_149)]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copied!" : "Copy"}
        </Button>

        {/* Like */}
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLike}
                disabled={!authedUser}
                className="relative transition-all duration-200"
              />
            }
          >
            <Heart
              className={`h-3.5 w-3.5 transition-colors ${liked ? "fill-rose-400 text-rose-400" : ""}`}
            />
            {likeCount > 0 && likeCount}
          </TooltipTrigger>
          <TooltipContent>
            {!authedUser ? "Log in to like" : liked ? "Unlike" : "Like"}
          </TooltipContent>
        </Tooltip>

        <div className="flex-1" />

        {/* Tags */}
        <div className="relative hidden sm:flex items-center gap-1">
          {piece.tags.slice(0, 3).map((tag) => (
            <TagPill key={tag} tag={tag} size="sm" />
          ))}
        </div>

        {authedUser && (
          <>
            <Separator orientation="vertical" className="!h-5 opacity-15" />
            {isOwner ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate(`/sessions/${piece.session_id}`, { state: { fromApp: true } })}
                  className="relative transition-all duration-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Session
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleUnpublish}
                  disabled={unpublishing}
                  className="relative transition-all duration-200 text-[oklch(0.704_0.191_22)] hover:text-[oklch(0.704_0.191_22)] hover:bg-[oklch(0.704_0.191_22_/_10%)]"
                >
                  {unpublishing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                  {unpublishing ? "Unpublishing..." : "Unpublish"}
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleUseInMySession}
                disabled={creatingSession}
                className="relative transition-all duration-200"
              >
                {creatingSession ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {creatingSession ? "Creating..." : "Use in My Session"}
              </Button>
            )}
          </>
        )}
      </div>

      {/* Description */}
      {piece.description && (
        <div className="border-b border-[oklch(1_0_0_/_4%)] px-4 py-2">
          <p className="text-xs text-white/35 leading-relaxed max-w-3xl">
            {piece.description}
          </p>
        </div>
      )}

      {/* Editor */}
      <div className="flex flex-1 overflow-hidden">
        <div
          className="relative flex-1 overflow-hidden"
          onKeyDown={(e) => e.preventDefault()}
          onPaste={(e) => e.preventDefault()}
          onCut={(e) => e.preventDefault()}
        >
          <StrudelEditor
            ref={editorRef}
            code={piece.code}
            isPlaying={isPlaying}
            onError={handleStrudelError}
          />

          {strudelError && (
            <div className="absolute bottom-0 left-0 right-0 z-10">
              <ErrorBar
                message={strudelError}
                onDismiss={clearStrudelError}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
