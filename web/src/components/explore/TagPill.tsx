interface TagPillProps {
  tag: string;
  active?: boolean;
  onClick?: () => void;
  size?: "sm" | "md";
}

export function TagPill({
  tag,
  active = false,
  onClick,
  size = "sm",
}: TagPillProps) {
  const sizeClasses =
    size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs";

  const classes = `inline-flex items-center rounded-full font-medium transition-colors duration-150 ${sizeClasses} ${
    active
      ? "bg-[oklch(0.541_0.281_293_/_20%)] text-[oklch(0.541_0.281_293)] border border-[oklch(0.541_0.281_293_/_30%)]"
      : "bg-white/[0.05] text-white/40 border border-white/[0.06]"
  }`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${classes} cursor-pointer hover:text-white/60 hover:bg-white/[0.08]`}
      >
        {tag}
      </button>
    );
  }

  return <span className={classes}>{tag}</span>;
}
