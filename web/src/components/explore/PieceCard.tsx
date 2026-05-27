import { useState, useCallback, useEffect } from "react";
import { Link } from "react-router";
import { Play, Square, Clock, Loader2, Heart } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { UserAvatarDisplay } from "@/components/ui/user-avatar";
import { TagPill } from "@/components/explore/TagPill";
import { likePiece, unlikePiece, type PieceSummary } from "@/lib/api";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";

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

interface PieceCardProps {
  piece: PieceSummary;
  isPlaying?: boolean;
  isLoading?: boolean;
  onPlay?: (pieceId: string) => void;
  onStop?: () => void;
}

export function PieceCard({
  piece,
  isPlaying = false,
  isLoading = false,
  onPlay,
  onStop,
}: PieceCardProps) {
  const { user } = useAuth();
  const [likeCount, setLikeCount] = useState(piece.like_count);
  const [liked, setLiked] = useState(piece.viewer_has_liked);

  useEffect(() => {
    setLikeCount(piece.like_count);
    setLiked(piece.viewer_has_liked);
  }, [piece.id, piece.like_count, piece.viewer_has_liked]);

  const handleLike = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      if (!user) return;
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
    },
    [liked, user, piece.id],
  );

  return (
    <div
      className={`group relative flex flex-col rounded-2xl border p-5 backdrop-blur-sm transition-all duration-300 ${
        isPlaying
          ? "border-[oklch(0.723_0.219_149_/_25%)] bg-[oklch(0.723_0.219_149_/_4%)] shadow-[0_0_24px_oklch(0.723_0.219_149_/_8%)]"
          : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12] hover:bg-white/[0.04]"
      }`}
    >
      {/* Playing indicator — animated left accent bar */}
      {isPlaying && (
        <div
          className="absolute left-0 top-4 bottom-4 w-[3px] rounded-full"
          style={{
            background: "linear-gradient(to bottom, oklch(0.723 0.219 149), oklch(0.541 0.281 293))",
            animation: "pulse 2s ease-in-out infinite",
          }}
        />
      )}

      {/* Play/Stop button */}
      {onPlay && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            if (isPlaying) {
              onStop?.();
            } else {
              onPlay(piece.id);
            }
          }}
          className={`absolute top-4 right-4 z-10 flex items-center justify-center w-10 h-10 rounded-full border transition-all duration-200 cursor-pointer active:scale-90 ${
            isPlaying
              ? "bg-[oklch(0.704_0.191_22_/_15%)] border-[oklch(0.704_0.191_22_/_30%)] text-[oklch(0.704_0.191_22)] shadow-[0_0_16px_oklch(0.704_0.191_22_/_20%)] opacity-100"
              : isLoading
                ? "bg-[oklch(0.541_0.281_293_/_10%)] border-[oklch(0.541_0.281_293_/_20%)] text-[oklch(0.541_0.281_293)] opacity-100"
                : "bg-[oklch(0.723_0.219_149_/_10%)] border-[oklch(0.723_0.219_149_/_20%)] text-[oklch(0.723_0.219_149)] opacity-0 group-hover:opacity-100 hover:bg-[oklch(0.723_0.219_149_/_20%)] hover:shadow-[0_0_16px_oklch(0.723_0.219_149_/_15%)]"
          }`}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isPlaying ? (
            <Square className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-4 w-4 ml-0.5" />
          )}
        </button>
      )}

      {/* Title — link to detail page */}
      <Link to={`/explore/${piece.id}`}>
        <h3 className="mb-2 text-[15px] font-semibold text-white leading-snug line-clamp-2 hover:text-[oklch(0.541_0.281_293)] transition-colors duration-200 pr-12">
          {piece.title}
        </h3>
      </Link>

      {/* Description */}
      {piece.description && (
        <p className="mb-3 text-xs leading-relaxed text-white/35 line-clamp-2">
          {piece.description}
        </p>
      )}

      {/* Tags */}
      {piece.tags.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1">
          {piece.tags.slice(0, 3).map((tag) => (
            <TagPill key={tag} tag={tag} size="sm" />
          ))}
          {piece.tags.length > 3 && (
            <span className="text-[11px] text-white/25 self-center">
              +{piece.tags.length - 3}
            </span>
          )}
        </div>
      )}

      <div className="mt-auto" />

      {/* Author + stats */}
      <div className="flex items-center justify-between pt-3 border-t border-white/[0.05]">
        <div className="flex items-center gap-2 min-w-0">
          <UserAvatarDisplay
            avatar={piece.author.avatar}
            username={piece.author.username}
            size="sm"
          />
          <span className="text-xs text-white/40 truncate">
            {piece.author.username}
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-white/25 shrink-0">
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={handleLike}
                  disabled={!user}
                  className={`flex items-center gap-1 transition-colors duration-200 ${
                    user
                      ? "cursor-pointer hover:text-rose-400"
                      : "cursor-not-allowed opacity-50"
                  } ${liked ? "text-rose-400" : ""}`}
                />
              }
            >
              <Heart
                className={`h-3 w-3 ${liked ? "fill-rose-400" : ""}`}
              />
              {likeCount}
            </TooltipTrigger>
            <TooltipContent>
              {!user ? "Log in to like" : liked ? "Unlike" : "Like"}
            </TooltipContent>
          </Tooltip>
          <span className="flex items-center gap-1">
            <Play className="h-3 w-3" />
            {piece.play_count}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatRelativeTime(piece.published_at)}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Skeleton placeholder for loading state */
export function PieceCardSkeleton() {
  return (
    <div className="flex flex-col rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
      <div className="h-5 w-3/4 rounded bg-white/[0.06] animate-pulse mb-3" />
      <div className="h-3 w-full rounded bg-white/[0.04] animate-pulse mb-1.5" />
      <div className="h-3 w-2/3 rounded bg-white/[0.04] animate-pulse mb-4" />
      <div className="flex gap-1 mb-4">
        <div className="h-5 w-12 rounded-full bg-white/[0.04] animate-pulse" />
        <div className="h-5 w-16 rounded-full bg-white/[0.04] animate-pulse" />
      </div>
      <div className="mt-auto" />
      <div className="flex items-center justify-between pt-3 border-t border-white/[0.05]">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-white/[0.06] animate-pulse" />
          <div className="h-3 w-16 rounded bg-white/[0.04] animate-pulse" />
        </div>
        <div className="h-3 w-20 rounded bg-white/[0.04] animate-pulse" />
      </div>
    </div>
  );
}
