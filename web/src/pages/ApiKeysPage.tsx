import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import {
  listApiKeys,
  createApiKey,
  deleteApiKey,
  type ApiKey,
  type ApiKeyWithSecret,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Plus,
  Trash2,
  Copy,
  Check,
  Key,
  Loader2,
  AlertTriangle,
  X,
} from "lucide-react";

export function ApiKeysPage() {
  useDocumentTitle("API Keys | StrudelHub");
  const { user } = useAuth();

  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [newKeyName, setNewKeyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [revealedKey, setRevealedKey] = useState<ApiKeyWithSecret | null>(null);
  const [copied, setCopied] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const fetchKeys = useCallback(async () => {
    try {
      const data = await listApiKeys();
      setKeys(data.keys);
    } catch {
      setError("Failed to load API keys");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  const handleCreate = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newKeyName.trim()) return;
      setCreating(true);
      setError("");
      try {
        const key = await createApiKey(newKeyName.trim());
        setRevealedKey(key);
        setNewKeyName("");
        await fetchKeys();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create key");
      } finally {
        setCreating(false);
      }
    },
    [newKeyName, fetchKeys],
  );

  const handleCopyKey = useCallback(async () => {
    if (!revealedKey) return;
    await navigator.clipboard.writeText(revealedKey.key);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [revealedKey]);

  const handleDelete = useCallback(
    async (keyId: string) => {
      setDeletingId(keyId);
      setError("");
      try {
        await deleteApiKey(keyId);
        setKeys((prev) => prev.filter((k) => k.id !== keyId));
        if (revealedKey?.id === keyId) setRevealedKey(null);
      } catch {
        setError("Failed to delete key");
      } finally {
        setDeletingId(null);
      }
    },
    [revealedKey],
  );

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          API Keys
        </h1>
        <p className="text-sm text-white/35 mt-1">
          Manage API keys for {user?.email}
        </p>
      </div>

      {error && (
        <div
          className="rounded-lg border px-4 py-3 text-sm mb-6"
          style={{
            background: "oklch(0.704 0.191 22 / 10%)",
            borderColor: "oklch(0.704 0.191 22 / 20%)",
            color: "oklch(0.704 0.191 22)",
          }}
        >
          {error}
        </div>
      )}

      {/* Create new key */}
      <div
        className="rounded-xl border p-6 mb-6"
        style={{
          background: "oklch(1 0 0 / 3%)",
          borderColor: "oklch(1 0 0 / 8%)",
        }}
      >
        <h2 className="text-sm font-semibold text-white/80 mb-4">
          Create new API key
        </h2>
        <form onSubmit={handleCreate} className="flex gap-3">
          <input
            type="text"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="Key name (e.g., My Agent)"
            maxLength={100}
            className="flex-1 rounded-lg border bg-[oklch(1_0_0_/_5%)] px-4 py-2.5 text-sm text-white placeholder-white/25 outline-none transition-colors focus:border-[oklch(0.541_0.281_293_/_40%)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_20%)]"
            style={{ borderColor: "oklch(1 0 0 / 10%)" }}
          />
          <Button
            type="submit"
            disabled={creating || !newKeyName.trim()}
            size="sm"
            className="h-[42px] px-5"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Generate
              </>
            )}
          </Button>
        </form>
      </div>

      {/* Revealed key */}
      {revealedKey && (
        <div
          className="rounded-xl border p-6 mb-6"
          style={{
            background: "oklch(0.723 0.219 149 / 5%)",
            borderColor: "oklch(0.723 0.219 149 / 20%)",
          }}
        >
          <div className="flex items-start gap-3 mb-4">
            <AlertTriangle className="h-5 w-5 text-[oklch(0.795_0.184_86)] shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-white/90">
                Your new API key
              </h3>
              <p className="text-xs text-white/40 mt-0.5">
                Copy this key now. You won't be able to see it again.
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setRevealedKey(null)}
              className="shrink-0 text-white/30 hover:text-white/60"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <code
              className="flex-1 rounded-lg border bg-[oklch(0_0_0_/_30%)] px-4 py-2.5 text-sm text-[oklch(0.723_0.219_149)] font-mono select-all break-all"
              style={{ borderColor: "oklch(0.723 0.219 149 / 15%)" }}
            >
              {revealedKey.key}
            </code>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopyKey}
              className="shrink-0"
            >
              {copied ? (
                <Check className="h-4 w-4 text-[oklch(0.723_0.219_149)]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Keys list */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{
          background: "oklch(1 0 0 / 3%)",
          borderColor: "oklch(1 0 0 / 8%)",
        }}
      >
        <div
          className="px-6 py-4 border-b"
          style={{ borderColor: "oklch(1 0 0 / 6%)" }}
        >
          <h2 className="text-sm font-semibold text-white/80">
            Your keys ({keys.length})
          </h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[oklch(0.541_0.281_293)]" />
          </div>
        ) : keys.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-white/30">
            <Key className="h-8 w-8 mb-3 opacity-50" />
            <p className="text-sm">No API keys yet</p>
          </div>
        ) : (
          <div
            className="divide-y"
            style={{ borderColor: "oklch(1 0 0 / 6%)" }}
          >
            {keys.map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between px-6 py-4 hover:bg-[oklch(1_0_0_/_3%)] transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-white/80 truncate">
                    {k.name}
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-white/30">
                    <span>Created {formatDate(k.created_at)}</span>
                    {k.last_used_at && (
                      <span>Last used {formatDate(k.last_used_at)}</span>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleDelete(k.id)}
                  disabled={deletingId === k.id}
                  className="text-white/30 hover:text-[oklch(0.704_0.191_22)] shrink-0"
                >
                  {deletingId === k.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
