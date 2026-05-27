import { useState, useRef, useEffect, useCallback } from "react";
import { Pencil } from "lucide-react";

interface EditableTextProps {
  value: string | null;
  onCommit: (newValue: string) => void;
  fallback?: string;
  maxLength?: number;
  className?: string;
  inputClassName?: string;
  readOnly?: boolean;
}

export function EditableText({
  value,
  onCommit,
  fallback = "Untitled Session",
  maxLength = 100,
  className = "",
  inputClassName = "",
  readOnly = false,
}: EditableTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const displayValue = value || fallback;

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const startEditing = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      setDraft(displayValue);
      setEditing(true);
    },
    [displayValue],
  );

  const commit = useCallback(() => {
    const trimmed = draft.trim().slice(0, maxLength);
    const final = trimmed || fallback;
    setEditing(false);
    if (final !== displayValue) {
      onCommit(final);
    }
  }, [draft, maxLength, fallback, value, onCommit]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        commit();
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setEditing(false);
      }
    },
    [commit],
  );

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={handleKeyDown}
        onClick={(e) => e.stopPropagation()}
        maxLength={maxLength}
        className={`rounded border bg-[oklch(1_0_0_/_5%)] px-1.5 py-0.5 text-sm text-white outline-none transition-colors focus:border-[oklch(0.541_0.281_293_/_40%)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_20%)] ${inputClassName}`}
        style={{ borderColor: "oklch(1 0 0 / 10%)" }}
      />
    );
  }

  return (
    <div
      className={`group inline-flex items-center gap-1.5 ${readOnly ? "cursor-default" : "cursor-pointer"} ${className}`}
      onClick={readOnly ? undefined : startEditing}
    >
      <span
        className={`truncate ${!value ? "italic text-white/30" : ""}`}
      >
        {displayValue}
      </span>
      {!readOnly && (
        <Pencil className="h-3 w-3 shrink-0 opacity-0 group-hover:opacity-40 transition-opacity" />
      )}
    </div>
  );
}
