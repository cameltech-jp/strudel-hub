import { useEffect } from "react";
import { Download, X, AlertCircle } from "lucide-react";
import type { RecorderStatus } from "@/hooks/useAudioRecorder";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

interface RecordingToastProps {
  status: RecorderStatus;
  progress: number;
  label: string;
  error: string | null;
  onCancel: () => void;
  onClearError: () => void;
}

export function RecordingToast({
  status,
  progress,
  label,
  error,
  onCancel,
  onClearError,
}: RecordingToastProps) {
  // Auto-dismiss error after 4 seconds (matches original showTemporaryError)
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(onClearError, 4000);
    return () => clearTimeout(timer);
  }, [error, onClearError]);

  // Show error toast
  if (error) {
    return (
      <div
        className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-2xl px-4 py-3 backdrop-blur-md border animate-in slide-in-from-bottom-4 fade-in duration-300"
        style={{
          background: "linear-gradient(135deg, oklch(0.15 0.02 280 / 90%), oklch(0.13 0.015 280 / 95%))",
          borderColor: "oklch(0.704 0.191 22 / 20%)",
          boxShadow: "0 8px 32px oklch(0 0 0 / 50%), 0 0 16px oklch(0.704 0.191 22 / 10%)",
        }}
      >
        <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-[oklch(0.704_0.191_22_/_12%)] border border-[oklch(0.704_0.191_22_/_20%)] shrink-0">
          <AlertCircle className="h-3.5 w-3.5 text-[oklch(0.704_0.191_22)]" />
        </div>
        <span className="text-sm font-medium text-[oklch(0.704_0.191_22)]">{error}</span>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 h-7 w-7 hover:bg-[oklch(0.704_0.191_22_/_10%)] transition-all duration-200"
          onClick={onClearError}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  // Show progress toast
  if (status === "idle") return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-2xl px-4 py-3 backdrop-blur-md border animate-in slide-in-from-bottom-4 fade-in duration-300"
      style={{
        background: "linear-gradient(135deg, oklch(0.15 0.02 280 / 90%), oklch(0.13 0.015 280 / 95%))",
        borderColor: "oklch(0.541 0.281 293 / 15%)",
        boxShadow: "0 8px 32px oklch(0 0 0 / 50%), 0 0 16px oklch(0.541 0.281 293 / 8%)",
      }}
    >
      <div className="relative flex items-center justify-center w-7 h-7 rounded-lg bg-[oklch(0.541_0.281_293_/_12%)] border border-[oklch(0.541_0.281_293_/_20%)] shrink-0">
        <Download className="h-3.5 w-3.5 text-[oklch(0.541_0.281_293)]" />
        <div className="absolute inset-0 rounded-lg bg-[oklch(0.541_0.281_293_/_15%)] animate-ping opacity-40" />
      </div>

      <div className="min-w-[180px]">
        <div className="text-[13px] font-medium text-[oklch(0.93_0.01_280)]">{label}</div>
        <Progress value={progress} className="mt-1.5 h-1.5" />
      </div>

      {status !== "converting" && (
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 h-7 w-7 hover:bg-[oklch(1_0_0_/_8%)] transition-all duration-200"
          onClick={onCancel}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
