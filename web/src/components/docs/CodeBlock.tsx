import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CodeBlock({
  children,
  title,
}: {
  children: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(children).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="group my-4 overflow-hidden rounded-xl border border-white/[0.08] bg-[oklch(0.10_0.015_280)]">
      {title && (
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2">
          <span className="text-xs text-white/25 font-mono">{title}</span>
          <button
            onClick={handleCopy}
            className="rounded p-1 text-white/25 transition-colors hover:text-white/50 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      )}
      <div className="relative">
        {!title && (
          <button
            onClick={handleCopy}
            className="absolute right-2 top-2 rounded p-1 text-white/25 opacity-0 transition-all hover:text-white/50 group-hover:opacity-100 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        )}
        <pre className="overflow-x-auto p-4 font-mono text-sm leading-relaxed text-white/50">
          <code>{children}</code>
        </pre>
      </div>
    </div>
  );
}
