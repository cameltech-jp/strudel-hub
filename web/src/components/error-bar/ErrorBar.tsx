import { useState, useCallback } from "react";
import { Copy, Check, X, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorBarProps {
  message: string;
  onDismiss: () => void;
}

export function ErrorBar({ message, onDismiss }: ErrorBarProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    if (!message) return;
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = message;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [message]);

  return (
    <div
      className="flex items-center gap-2.5 px-4 py-2 font-mono text-[13px] border-t backdrop-blur-sm"
      style={{
        background: "linear-gradient(90deg, oklch(0.704 0.191 22 / 10%), oklch(0.704 0.191 22 / 6%))",
        borderColor: "oklch(0.704 0.191 22 / 20%)",
        color: "oklch(0.704 0.191 22)",
        boxShadow: "0 -4px 16px oklch(0.704 0.191 22 / 6%)",
      }}
    >
      <div className="flex items-center justify-center w-5 h-5 rounded bg-[oklch(0.704_0.191_22_/_12%)] border border-[oklch(0.704_0.191_22_/_20%)] shrink-0">
        <AlertTriangle className="h-3 w-3" />
      </div>
      <span className="flex-1 truncate">
        {message}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 h-6 w-6 text-[oklch(0.704_0.191_22_/_70%)] hover:text-[oklch(0.704_0.191_22)] hover:bg-[oklch(0.704_0.191_22_/_12%)] transition-all duration-200"
        onClick={handleCopy}
        title="Copy error"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 h-6 w-6 text-[oklch(0.704_0.191_22_/_70%)] hover:text-[oklch(0.704_0.191_22)] hover:bg-[oklch(0.704_0.191_22_/_12%)] transition-all duration-200"
        onClick={onDismiss}
        title="Dismiss"
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
