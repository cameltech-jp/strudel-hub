import { useState, useEffect, useCallback } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  updateSessionSettings,
  type SessionVisibility,
  type AgentMode,
} from "@/lib/api";
import { Lock, Eye, Globe, Loader2, Zap, ScanSearch } from "lucide-react";

interface SessionSettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  initialName: string | null;
  initialVisibility: SessionVisibility;
  initialAgentMode: AgentMode;
  onSaved: (
    name: string | null,
    visibility: SessionVisibility,
    agentMode: AgentMode,
  ) => void;
}

const visibilityOptions: {
  value: SessionVisibility;
  label: string;
  description: string;
  icon: typeof Lock;
}[] = [
  {
    value: "private",
    label: "Private",
    description: "Only you can access",
    icon: Lock,
  },
  {
    value: "public_read",
    label: "Public (view only)",
    description: "Anyone can listen; only you can save",
    icon: Eye,
  },
  {
    value: "public_all",
    label: "Public (collaborative)",
    description: "Anyone can edit and save",
    icon: Globe,
  },
];

const agentModeOptions: {
  value: AgentMode;
  label: string;
  description: string;
  icon: typeof Zap;
}[] = [
  {
    value: "auto",
    label: "Auto",
    description: "Agent code applies instantly",
    icon: Zap,
  },
  {
    value: "review",
    label: "Review First",
    description: "Review agent code before applying",
    icon: ScanSearch,
  },
];

export function SessionSettingsSheet({
  open,
  onOpenChange,
  sessionId,
  initialName,
  initialVisibility,
  initialAgentMode,
  onSaved,
}: SessionSettingsSheetProps) {
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<SessionVisibility>("private");
  const [agentMode, setAgentMode] = useState<AgentMode>("auto");
  const [saving, setSaving] = useState(false);

  // Sync form state when the sheet opens with new data
  useEffect(() => {
    if (open) {
      setName(initialName || "");
      setVisibility(initialVisibility);
      setAgentMode(initialAgentMode);
    }
  }, [open, initialName, initialVisibility, initialAgentMode]);

  const handleSave = useCallback(async () => {
    if (!sessionId) return;
    setSaving(true);
    try {
      const trimmed = name.trim() || "Untitled Session";
      const result = await updateSessionSettings(sessionId, {
        name: trimmed,
        visibility,
        agent_mode: agentMode,
      });
      onSaved(result.name, result.visibility, result.agent_mode);
      onOpenChange(false);
    } catch {
      // silent
    } finally {
      setSaving(false);
    }
  }, [sessionId, name, visibility, agentMode, onSaved, onOpenChange]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Session Settings</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col flex-1 p-5">
          <div className="space-y-5 flex-1">
            {/* Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/50 uppercase tracking-wider">
                Name
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                className="w-full rounded-lg border bg-[oklch(1_0_0_/_5%)] px-3 py-2 text-sm text-white placeholder-white/25 outline-none transition-colors focus:border-[oklch(0.541_0.281_293_/_40%)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_20%)]"
                style={{ borderColor: "oklch(1 0 0 / 10%)" }}
                placeholder="Session name"
              />
            </div>

            {/* Visibility */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/50 uppercase tracking-wider">
                Visibility
              </label>
              <div className="space-y-1.5">
                {visibilityOptions.map((opt) => {
                  const Icon = opt.icon;
                  const selected = visibility === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-all ${
                        selected
                          ? "border-[oklch(0.541_0.281_293_/_40%)] bg-[oklch(0.541_0.281_293_/_8%)]"
                          : "border-[oklch(1_0_0_/_8%)] bg-transparent hover:border-[oklch(1_0_0_/_15%)]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="visibility"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setVisibility(opt.value)}
                        className="sr-only"
                      />
                      <Icon
                        className={`h-4 w-4 mt-0.5 shrink-0 ${
                          selected ? "text-[oklch(0.541_0.281_293)]" : "text-white/30"
                        }`}
                      />
                      <div>
                        <div
                          className={`text-sm font-medium ${
                            selected ? "text-white" : "text-white/70"
                          }`}
                        >
                          {opt.label}
                        </div>
                        <div className="text-xs text-white/35 mt-0.5">
                          {opt.description}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Agent Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/50 uppercase tracking-wider">
                Agent Mode
              </label>
              <div className="space-y-1.5">
                {agentModeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const selected = agentMode === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-all ${
                        selected
                          ? "border-[oklch(0.541_0.281_293_/_40%)] bg-[oklch(0.541_0.281_293_/_8%)]"
                          : "border-[oklch(1_0_0_/_8%)] bg-transparent hover:border-[oklch(1_0_0_/_15%)]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="agentMode"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setAgentMode(opt.value)}
                        className="sr-only"
                      />
                      <Icon
                        className={`h-4 w-4 mt-0.5 shrink-0 ${
                          selected ? "text-[oklch(0.541_0.281_293)]" : "text-white/30"
                        }`}
                      />
                      <div>
                        <div
                          className={`text-sm font-medium ${
                            selected ? "text-white" : "text-white/70"
                          }`}
                        >
                          {opt.label}
                        </div>
                        <div className="text-xs text-white/35 mt-0.5">
                          {opt.description}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-5 mt-5 border-t" style={{ borderColor: "oklch(1 0 0 / 8%)" }}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving}
              className="glow-primary glow-primary-hover font-semibold"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
