import { useState, useEffect, useCallback, useRef } from "react";
import { fetchVersions, fetchVersion } from "@/lib/api";
import type { VersionItem } from "@/types/session";
import { RotateCcw, X, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const PAGE_SIZE = 20;

interface HistoryPanelProps {
  sessionId: string;
  /** Increments when the list should be refreshed (SSE code change, save, etc.) */
  refreshKey: number;
  onPreview: (code: string) => void;
  onCancelPreview: () => void;
  onRevert: (code: string) => void;
}

function timeAgo(dateStr: string): string {
  const seconds = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / 1000,
  );
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function HistoryPanel({
  sessionId,
  refreshKey,
  onPreview,
  onCancelPreview,
  onRevert,
}: HistoryPanelProps) {
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState<number | null>(null);
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const offsetRef = useRef(0);

  // Reload from scratch (reset offset, clear list)
  const reloadVersions = useCallback(async () => {
    setLoading(true);
    offsetRef.current = 0;
    try {
      const data = await fetchVersions(sessionId, PAGE_SIZE, 0);
      setVersions(data.versions);
      setTotal(data.total);
      offsetRef.current = data.versions.length;
    } catch {
      // Versions may not be available without DB
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  // Load next page (append)
  const loadMore = useCallback(async () => {
    if (loading) return;
    setLoading(true);
    try {
      const data = await fetchVersions(sessionId, PAGE_SIZE, offsetRef.current);
      setVersions((prev) => [...prev, ...data.versions]);
      setTotal(data.total);
      offsetRef.current += data.versions.length;
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [sessionId, loading]);

  // Reload on mount and when refreshKey changes (SSE code change, save, etc.)
  useEffect(() => {
    // Cancel any active preview on refresh (matches original behavior)
    if (previewing !== null) {
      setPreviewing(null);
      setPreviewCode(null);
      onCancelPreview();
    }
    reloadVersions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, reloadVersions]);

  const handlePreview = useCallback(
    async (version: number) => {
      try {
        const data = await fetchVersion(sessionId, version);
        setPreviewing(version);
        setPreviewCode(data.code);
        // Apply preview code to the editor (matches original applyCodeToEditor)
        onPreview(data.code);
      } catch {
        // ignore
      }
    },
    [sessionId, onPreview],
  );

  const handleRevert = useCallback(() => {
    if (previewCode !== null) {
      onRevert(previewCode);
      setPreviewing(null);
      setPreviewCode(null);
      reloadVersions();
    }
  }, [previewCode, onRevert, reloadVersions]);

  const handleCancelPreview = useCallback(() => {
    setPreviewing(null);
    setPreviewCode(null);
    onCancelPreview();
  }, [onCancelPreview]);

  const hasMore = versions.length < total;

  return (
    <div className="min-w-72 w-72 border-l border-[oklch(1_0_0_/_6%)] flex flex-col bg-gradient-to-b from-[oklch(0.13_0.018_280)] to-[oklch(0.11_0.012_280)]">
      {/* Header */}
      <div className="relative flex items-center justify-between px-4 py-3 border-b border-[oklch(1_0_0_/_6%)]">
        <div className="absolute inset-0 bg-gradient-to-r from-[oklch(0.541_0.281_293_/_4%)] to-transparent pointer-events-none" />
        <div className="relative flex items-center gap-2.5">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-[oklch(0.541_0.281_293_/_12%)] border border-[oklch(0.541_0.281_293_/_20%)]">
            <Clock className="h-3 w-3 text-[oklch(0.541_0.281_293)]" />
          </div>
          <span className="text-[13px] font-semibold tracking-tight text-[oklch(0.93_0.01_280)]">
            History
          </span>
          <span className="flex items-center justify-center min-w-[20px] h-[18px] rounded-full bg-[oklch(1_0_0_/_6%)] px-1.5 text-[10px] font-medium text-[oklch(0.65_0.02_280)]">
            {total}
          </span>
        </div>
      </div>

      {/* Preview actions */}
      {previewing !== null && (
        <div className="relative flex items-center gap-2 px-4 py-2.5 border-b border-[oklch(0.541_0.281_293_/_15%)] bg-[oklch(0.541_0.281_293_/_6%)]">
          <div className="absolute inset-0 bg-gradient-to-r from-[oklch(0.541_0.281_293_/_8%)] to-transparent pointer-events-none" />
          <span className="relative text-xs text-[oklch(0.541_0.281_293)] flex-1 font-semibold tracking-wide">
            Preview v{previewing}
          </span>
          <Button
            size="sm"
            onClick={handleRevert}
            className="relative bg-[oklch(0.541_0.281_293_/_15%)] text-[oklch(0.541_0.281_293)] hover:bg-[oklch(0.541_0.281_293_/_25%)] border border-[oklch(0.541_0.281_293_/_25%)] shadow-[0_0_8px_oklch(0.541_0.281_293_/_10%)] hover:shadow-[0_0_12px_oklch(0.541_0.281_293_/_20%)] transition-all duration-200"
          >
            <RotateCcw className="h-3 w-3" />
            Revert
          </Button>
          <Button variant="ghost" size="icon" className="relative h-7 w-7 hover:bg-[oklch(1_0_0_/_8%)] transition-all duration-200" onClick={handleCancelPreview}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Version list */}
      <div className="flex-1 overflow-y-auto history-scrollbar">
        {loading && versions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-6 text-sm text-[oklch(0.55_0.02_280)]">
            <div className="w-5 h-5 border-2 border-[oklch(0.541_0.281_293_/_30%)] border-t-[oklch(0.541_0.281_293)] rounded-full animate-spin" />
            Loading...
          </div>
        ) : versions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-6 text-sm text-[oklch(0.55_0.02_280)]">
            <Clock className="h-5 w-5 opacity-30" />
            No versions yet
          </div>
        ) : (
          <>
            <div className="py-1">
              {versions.map((v, i) => (
                <button
                  key={v.version}
                  onClick={() => handlePreview(v.version)}
                  className={`group w-full flex items-center gap-2.5 px-4 py-2.5 text-left text-sm transition-all duration-150 cursor-pointer ${
                    previewing === v.version
                      ? "bg-[oklch(0.541_0.281_293_/_10%)] shadow-[inset_2px_0_0_oklch(0.541_0.281_293)]"
                      : "hover:bg-[oklch(1_0_0_/_4%)]"
                  } ${i > 0 ? "border-t border-[oklch(1_0_0_/_3%)]" : ""}`}
                >
                  <span className={`font-mono text-[11px] font-medium ${
                    previewing === v.version ? "text-[oklch(0.541_0.281_293)]" : "text-[oklch(0.55_0.02_280)]"
                  }`}>
                    v{v.version}
                  </span>
                  <Badge
                    variant="secondary"
                    className={`text-[10px] px-1.5 py-0 border font-medium ${
                      v.source === "agent"
                        ? "bg-[oklch(0.541_0.281_293_/_10%)] text-[oklch(0.541_0.281_293)] border-[oklch(0.541_0.281_293_/_20%)]"
                        : "bg-[oklch(0.723_0.219_149_/_10%)] text-[oklch(0.723_0.219_149)] border-[oklch(0.723_0.219_149_/_20%)]"
                    }`}
                  >
                    {v.source}
                  </Badge>
                  <span className="flex-1" />
                  <span className="text-[11px] text-[oklch(0.45_0.02_280)] group-hover:text-[oklch(0.55_0.02_280)] transition-colors duration-150">
                    {timeAgo(v.created_at)}
                  </span>
                </button>
              ))}
            </div>
            {hasMore && (
              <div className="p-3 text-center border-t border-[oklch(1_0_0_/_4%)]">
                <Button variant="ghost" size="sm" onClick={loadMore} disabled={loading} className="transition-all duration-200">
                  {loading ? "Loading..." : "Load more"}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
