import { Lock, Eye, Globe } from "lucide-react";
import type { SessionVisibility } from "@/lib/api";

interface VisibilityBadgeProps {
  visibility: SessionVisibility;
  size?: "xs" | "sm";
}

const config = {
  private: {
    label: "Private",
    icon: Lock,
    bg: "oklch(0.55 0.02 280 / 12%)",
    border: "oklch(0.55 0.02 280 / 20%)",
    text: "oklch(0.55 0.02 280)",
  },
  public_read: {
    label: "View Only",
    icon: Eye,
    bg: "oklch(0.795 0.184 86 / 12%)",
    border: "oklch(0.795 0.184 86 / 20%)",
    text: "oklch(0.795 0.184 86)",
  },
  public_all: {
    label: "Public",
    icon: Globe,
    bg: "oklch(0.723 0.219 149 / 12%)",
    border: "oklch(0.723 0.219 149 / 20%)",
    text: "oklch(0.723 0.219 149)",
  },
} as const;

export function VisibilityBadge({ visibility, size = "xs" }: VisibilityBadgeProps) {
  const c = config[visibility];
  const Icon = c.icon;
  const isXs = size === "xs";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold uppercase tracking-wider leading-none ${
        isXs ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[10px]"
      }`}
      style={{
        background: c.bg,
        border: `1px solid ${c.border}`,
        color: c.text,
      }}
    >
      <Icon className={isXs ? "h-2.5 w-2.5" : "h-3 w-3"} />
      {c.label}
    </span>
  );
}
