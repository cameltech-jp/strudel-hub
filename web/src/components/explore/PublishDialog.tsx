import { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  publishSession,
  unpublishSession,
  type SessionPiece,
} from "@/lib/api";

const inputClasses =
  "w-full rounded-lg border bg-[oklch(1_0_0_/_5%)] px-4 py-2.5 text-sm text-white placeholder-white/25 outline-none transition-colors focus:border-[oklch(0.541_0.281_293_/_40%)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_20%)]";

interface PublishDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  sessionCode: string;
  existingPiece: SessionPiece | null;
  isDirty?: boolean;
  onSave?: () => Promise<void>;
  onPublished: (piece: SessionPiece) => void;
  onUnpublished: () => void;
}

export function PublishDialog({
  open,
  onOpenChange,
  sessionId,
  sessionCode,
  existingPiece,
  isDirty = false,
  onSave,
  onPublished,
  onUnpublished,
}: PublishDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);

  // Pre-fill when opening with existing piece
  useEffect(() => {
    if (open && existingPiece) {
      setTitle(existingPiece.title);
      setDescription(existingPiece.description || "");
      setTags(existingPiece.tags);
      setTagInput("");
    } else if (open) {
      setTitle("");
      setDescription("");
      setTags([]);
      setTagInput("");
    }
  }, [open, existingPiece]);

  const addTag = useCallback(() => {
    const newTag = tagInput.trim().toLowerCase();
    if (newTag && tags.length < 10 && !tags.includes(newTag)) {
      setTags((prev) => [...prev, newTag]);
    }
    setTagInput("");
  }, [tagInput, tags]);

  const handleTagKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        addTag();
      }
      if (e.key === "Backspace" && !tagInput && tags.length > 0) {
        setTags((prev) => prev.slice(0, -1));
      }
    },
    [addTag, tagInput, tags],
  );

  const removeTag = useCallback((tag: string) => {
    setTags((prev) => prev.filter((t) => t !== tag));
  }, []);

  const handlePublish = useCallback(async () => {
    if (!title.trim()) return;
    setPublishing(true);
    try {
      // Save unsaved editor changes first so session.code is up to date
      if (isDirty && onSave) {
        await onSave();
      }
      const piece = await publishSession(sessionId, {
        title: title.trim(),
        description: description.trim() || undefined,
        tags,
      });
      onPublished(piece);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish");
    } finally {
      setPublishing(false);
    }
  }, [sessionId, title, description, tags, onPublished, onOpenChange]);

  const handleUnpublish = useCallback(async () => {
    setUnpublishing(true);
    try {
      await unpublishSession(sessionId);
      onUnpublished();
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to unpublish",
      );
    } finally {
      setUnpublishing(false);
    }
  }, [sessionId, onUnpublished, onOpenChange]);

  const codePreview = sessionCode
    .split("\n")
    .slice(0, 6)
    .join("\n");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogTitle>
          {existingPiece?.is_published ? "Update Published Piece" : "Publish to Gallery"}
        </DialogTitle>
        <DialogDescription>
          {existingPiece?.is_published
            ? "Update the published snapshot with your current code."
            : "Share a snapshot of your code in the public gallery."}
        </DialogDescription>

        <div className="mt-5 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">
              Title <span className="text-[oklch(0.704_0.191_22)]">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your piece a name..."
              maxLength={200}
              className={inputClasses}
              style={{ borderColor: "oklch(1 0 0 / 10%)" }}
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this piece sound like?"
              rows={2}
              className={inputClasses + " resize-none"}
              style={{ borderColor: "oklch(1 0 0 / 10%)" }}
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">
              Tags <span className="text-white/25">(max 10)</span>
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full bg-[oklch(0.541_0.281_293_/_15%)] text-[oklch(0.541_0.281_293)] border border-[oklch(0.541_0.281_293_/_25%)] px-2 py-0.5 text-[11px] font-medium"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="cursor-pointer hover:text-white transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={addTag}
              placeholder={
                tags.length >= 10
                  ? "Max tags reached"
                  : "Type a tag and press Enter..."
              }
              disabled={tags.length >= 10}
              className={inputClasses}
              style={{ borderColor: "oklch(1 0 0 / 10%)" }}
            />
          </div>

          {/* Code preview */}
          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">
              Code snapshot
            </label>
            <pre className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-xs font-mono text-white/50 leading-relaxed overflow-hidden max-h-32">
              {codePreview}
              {sessionCode.split("\n").length > 6 && (
                <span className="text-white/20">
                  {"\n"}... ({sessionCode.split("\n").length - 6} more lines)
                </span>
              )}
            </pre>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between mt-6">
          <div>
            {existingPiece?.is_published && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleUnpublish}
                disabled={publishing || unpublishing}
                className="text-[oklch(0.704_0.191_22)] hover:text-[oklch(0.704_0.191_22)] hover:bg-[oklch(0.704_0.191_22_/_10%)]"
              >
                {unpublishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Unpublish"
                )}
              </Button>
            )}
          </div>
          <div className="flex gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={publishing || unpublishing}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handlePublish}
              disabled={!title.trim() || publishing || unpublishing}
              className="bg-[oklch(0.541_0.281_293)] text-white hover:brightness-110"
            >
              {publishing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : existingPiece?.is_published ? (
                "Update"
              ) : (
                "Publish"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
