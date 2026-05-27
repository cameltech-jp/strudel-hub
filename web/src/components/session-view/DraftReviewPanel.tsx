import { useState, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { DiffViewer } from "@/components/session-view/DiffViewer";
import { Loader2, Check, X, ScanSearch } from "lucide-react";

interface DraftReviewPanelProps {
  onOpenChange: (open: boolean) => void;
  currentCode: string;
  draftCode: string;
  draftCreatedAt: string | null;
  onAccept: (code: string) => Promise<void>;
  onDecline: () => Promise<void>;
}

function formatTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

export function DraftReviewPanel({
  onOpenChange,
  currentCode,
  draftCode,
  draftCreatedAt,
  onAccept,
  onDecline,
}: DraftReviewPanelProps) {
  const [loading, setLoading] = useState<"accept" | "decline" | null>(null);
  const [editedCode, setEditedCode] = useState(draftCode);

  // Reset editedCode when a new draft arrives
  useEffect(() => {
    setEditedCode(draftCode);
  }, [draftCode]);

  const isEdited = editedCode !== draftCode;

  const handleAccept = useCallback(async () => {
    setLoading("accept");
    try {
      await onAccept(editedCode);
    } finally {
      setLoading(null);
    }
  }, [onAccept, editedCode]);

  const handleDecline = useCallback(async () => {
    setLoading("decline");
    try {
      await onDecline();
    } finally {
      setLoading(null);
    }
  }, [onDecline]);

  return (
    <div className="min-w-[50vw] w-[50vw] h-full border-l border-[oklch(1_0_0_/_6%)] flex flex-col bg-gradient-to-b from-[oklch(0.13_0.018_280)] to-[oklch(0.11_0.012_280)]">
      {/* Header */}
      <div className="relative flex items-center justify-between px-4 py-3 border-b border-[oklch(1_0_0_/_6%)]">
        <div className="absolute inset-0 bg-gradient-to-r from-[oklch(0.75_0.15_60_/_4%)] to-transparent pointer-events-none" />
        <div className="relative flex items-center gap-2.5">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-[oklch(0.75_0.15_60_/_12%)] border border-[oklch(0.75_0.15_60_/_20%)]">
            <ScanSearch className="h-3 w-3 text-[oklch(0.75_0.15_60)]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold tracking-tight text-[oklch(0.93_0.01_280)]">
                Review Agent Code
              </span>
              {isEdited && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[oklch(0.541_0.281_293_/_15%)] text-[oklch(0.541_0.281_293)]">
                  edited
                </span>
              )}
            </div>
            <p className="text-[11px] text-[oklch(0.65_0.02_280)]">
              The agent has proposed code changes.
              {draftCreatedAt && (
                <span className="ml-1 text-white/30">
                  Received {formatTimeAgo(draftCreatedAt)}
                </span>
              )}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onOpenChange(false)}
          className="relative h-6 w-6 text-[oklch(0.65_0.02_280)] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Content — editable diff viewer */}
      <div className="flex-1 overflow-hidden px-4 pb-4">
        <DiffViewer
          oldCode={currentCode}
          newCode={draftCode}
          editable
          onCodeChange={setEditedCode}
        />
      </div>

      {/* Footer — accept/decline actions */}
      <div className="flex items-center justify-end gap-3 px-4 py-3 border-t border-[oklch(1_0_0_/_6%)]">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDecline}
          disabled={loading !== null}
          className="text-[oklch(0.704_0.191_22)] hover:bg-[oklch(0.704_0.191_22_/_10%)]"
        >
          {loading === "decline" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <X className="h-3.5 w-3.5" />
          )}
          Decline
        </Button>
        <Button
          size="sm"
          onClick={handleAccept}
          disabled={loading !== null}
          className="glow-primary glow-primary-hover font-semibold"
        >
          {loading === "accept" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          Accept Changes
        </Button>
      </div>
    </div>
  );
}
