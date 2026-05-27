import { useParams, Link, useNavigate, useLocation } from "react-router";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useSession } from "@/hooks/useSession";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useManualRecorder } from "@/hooks/useManualRecorder";
import { StrudelEditor } from "@/components/strudel-editor/StrudelEditor";
import type { StrudelEditorHandle } from "@/components/strudel-editor/StrudelEditor";
import { HistoryPanel } from "@/components/history-panel/HistoryPanel";
import { RecordingToast } from "@/components/recording-toast/RecordingToast";
import { ErrorBar } from "@/components/error-bar/ErrorBar";
import { useState, useRef, useCallback, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { syncSession, createSession, getSession, updateSessionSettings, getSessionPiece, acceptDraft, declineDraft, type SessionVisibility, type AgentMode, type SessionPiece } from "@/lib/api";
import { convertMusicXml } from "@/lib/musicxml-converter";
import { convertToMusicXml } from "@/lib/strudel-to-musicxml";
import { SkillPanel } from "@/components/skill-panel/SkillPanel";
import { PublishDialog } from "@/components/explore/PublishDialog";
import { toast } from "sonner";
import { VisibilityBadge } from "@/components/session-view/VisibilityBadge";
import { DraftReviewPanel } from "@/components/session-view/DraftReviewPanel";
import { SessionSettingsSheet } from "@/components/session-view/SessionSettingsSheet";
import {
  Play,
  Square,
  Copy,
  Check,
  Save,
  History,
  Upload,
  Download,
  RefreshCw,
  Volume2,
  Plus,
  Globe,
  Bot,
  EllipsisVertical,
  Circle,
  Settings,
  ScanSearch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditableText } from "@/components/ui/editable-text";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function fallbackCopyToClipboard(text: string): boolean {
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  textArea.style.top = "-9999px";
  textArea.style.opacity = "0";
  textArea.setAttribute("readonly", "");
  document.body.appendChild(textArea);
  textArea.focus({ preventScroll: true });
  textArea.select();
  let success = false;
  try {
    success = document.execCommand("copy");
  } catch {
    // ignore
  }
  document.body.removeChild(textArea);
  window.scrollTo(scrollX, scrollY);
  return success;
}

export function SessionView() {
  useDocumentTitle("Session | StrudelHub");
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  // Capture the flag once; clear it from history so it doesn't survive page reload
  const [skipAudioOverlay] = useState(() => {
    const fromApp = Boolean((location.state as { fromApp?: boolean })?.fromApp);
    if (fromApp) {
      window.history.replaceState({}, "");
    }
    return fromApp;
  });
  const {
    state,
    ready,
    status,
    audioUnlocked,
    unlockAudio,
    syncCode,
    syncPlaying,
    serverCodeRef,
    sseCodeVersion,
    draftCode,
    draftCreatedAt,
    setDraftCode,
    setDraftCreatedAt,
  } = useSession(id, () => navigate(user ? "/sessions" : "/"), skipAudioOverlay);
  const recorder = useAudioRecorder(id);
  const manualRecorder = useManualRecorder(id);

  const editorRef = useRef<StrudelEditorHandle>(null);
  const recGroupRef = useRef<HTMLDivElement>(null);

  const strudelInputRef = useRef<HTMLInputElement>(null);
  const musicxmlInputRef = useRef<HTMLInputElement>(null);

  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [converting, setConverting] = useState(false);
  const [convertingMxl, setConvertingMxl] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [strudelError, setStrudelError] = useState<string | null>(null);
  const [sessionName, setSessionName] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<SessionVisibility>("private");
  const [agentMode, setAgentMode] = useState<AgentMode>("auto");
  const [ownerId, setOwnerId] = useState<string | null | undefined>(undefined);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftReviewOpen, setDraftReviewOpen] = useState(false);
  const [publishedPiece, setPublishedPiece] = useState<SessionPiece | null>(null);
  const [publishCodeSnapshot, setPublishCodeSnapshot] = useState("");

  // Derive ownership and permissions (undefined = not yet loaded)
  const isOwner = user !== null && ownerId !== undefined && user.id === ownerId;
  const canSyncPlayState = isOwner;
  const canWrite = isOwner || visibility === "public_all";

  // Local playing state for non-owners on public_read (not synced to server)
  const [localPlaying, setLocalPlaying] = useState(false);
  const isPlaying = canSyncPlayState ? state.isPlaying : localPlaying;

  // Track whether editor content differs from server code (for Save button)
  const [saveEnabled, setSaveEnabled] = useState(false);
  // Track the code that was last evaluated (for Update button dirty state)
  const [activeCode, setActiveCode] = useState<string>(state.code);
  // Track whether editor content differs from active code while playing (for Update button)
  const [isUpdateDirty, setIsUpdateDirty] = useState(false);
  // Track code before history preview so we can restore on cancel
  const codeBeforePreviewRef = useRef<string | null>(null);
  // Counter to trigger history panel refresh
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  // --- Refs for stable callbacks (avoid recreating callbacks that reach StrudelEditor) ---
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const activeCodeRef = useRef(activeCode);
  activeCodeRef.current = activeCode;
  const historyOpenRef = useRef(historyOpen);
  historyOpenRef.current = historyOpen;

  // --- Load session metadata ---
  useEffect(() => {
    if (!id) return;
    getSession(id)
      .then((s) => {
        setSessionName(s.name);
        setVisibility(s.visibility);
        setAgentMode(s.agent_mode);
        setOwnerId(s.owner_id);
        if (s.draft_code) {
          setDraftCode(s.draft_code);
          setDraftCreatedAt(s.draft_created_at);
        }
      })
      .catch(() => {});
  }, [id]);

  // --- Load published piece status (owner only) ---
  useEffect(() => {
    if (!isOwner || !id) return;
    getSessionPiece(id)
      .then((piece) => setPublishedPiece(piece))
      .catch(() => {});
  }, [isOwner, id]);

  // --- Dirty state helpers ---

  // Stable: reads all changing values from refs
  const recalcDirtyState = useCallback(() => {
    if (!editorRef.current) return;
    const currentCode = editorRef.current.getCode();
    setSaveEnabled(currentCode !== serverCodeRef.current);
    setIsUpdateDirty(isPlayingRef.current && currentCode !== activeCodeRef.current);
  }, [serverCodeRef]);

  // Recalculate dirty state when play state or active code changes
  useEffect(() => {
    recalcDirtyState();
  }, [isPlaying, activeCode, recalcDirtyState]);

  // Refresh history when panel is opened (catches saves that happened while closed)
  useEffect(() => {
    if (historyOpen) {
      setHistoryRefreshKey((k) => k + 1);
    }
  }, [historyOpen]);

  // --- SSE code change side effects ---
  // SSE delivers server code — editor and server are in sync, so save is clean
  useEffect(() => {
    setStrudelError(null);
    setSaveEnabled(false);
    if (historyOpenRef.current) {
      setHistoryRefreshKey((k) => k + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sseCodeVersion]);

  // --- Draft review ---
  // Auto-open draft review dialog when a genuinely new draft arrives
  const prevDraftCodeRef = useRef<string | null>(null);
  useEffect(() => {
    if (draftCode !== null && prevDraftCodeRef.current !== draftCode) {
      setDraftReviewOpen(true);
      setHistoryOpen(false);
      setSkillOpen(false);
    }
    prevDraftCodeRef.current = draftCode;
  }, [draftCode]);

  const handleAcceptDraft = useCallback(async (code: string) => {
    if (!id) return;
    try {
      const result = await acceptDraft(id, code);
      // Apply accepted code immediately (don't wait for SSE round-trip)
      editorRef.current?.setCode(result.code);
      serverCodeRef.current = result.code;
      setSaveEnabled(false);
      setDraftCode(null);
      setDraftCreatedAt(null);
      setDraftReviewOpen(false);
      toast.success("Draft accepted");
    } catch {
      toast.error("Failed to accept draft");
    }
  }, [id, setDraftCode, setDraftCreatedAt, serverCodeRef]);

  const handleDeclineDraft = useCallback(async () => {
    if (!id) return;
    try {
      await declineDraft(id);
      setDraftCode(null);
      setDraftCreatedAt(null);
      setDraftReviewOpen(false);
      toast.success("Draft declined");
    } catch {
      toast.error("Failed to decline draft");
    }
  }, [id, setDraftCode, setDraftCreatedAt]);

  const handleSettingsSaved = useCallback(
    (name: string | null, vis: SessionVisibility, mode: AgentMode) => {
      setSessionName(name);
      setVisibility(vis);
      setAgentMode(mode);
    },
    [],
  );

  // --- Strudel error handling ---

  // Stable: reads isPlaying from ref, syncPlaying depends only on sessionId
  const handleStrudelError = useCallback(
    (message: string) => {
      setStrudelError(message);
      // Sync play state with actual scheduler state
      const actuallyPlaying = editorRef.current?.isSchedulerPlaying() ?? false;
      if (isPlayingRef.current !== actuallyPlaying) {
        syncPlaying(actuallyPlaying);
      }
    },
    [syncPlaying],
  );

  const clearStrudelError = useCallback(() => {
    setStrudelError(null);
  }, []);

  // --- applyCodeToEditor: matches original helper used by uploads and history ---
  const applyCodeToEditor = useCallback(
    (code: string) => {
      editorRef.current?.setCode(code);
      setSaveEnabled(code !== serverCodeRef.current);
    },
    [serverCodeRef],
  );

  // --- Play / Stop / Update ---

  const handlePlay = useCallback(async () => {
    clearStrudelError();
    editorRef.current?.evaluate();
    setActiveCode(editorRef.current?.getCode() ?? "");
    if (canSyncPlayState) {
      await syncPlaying(true);
    } else {
      setLocalPlaying(true);
    }
  }, [syncPlaying, clearStrudelError, canSyncPlayState]);

  const handleStop = useCallback(async () => {
    editorRef.current?.stop();
    clearStrudelError();
    if (canSyncPlayState) {
      await syncPlaying(false);
    } else {
      setLocalPlaying(false);
    }
  }, [syncPlaying, clearStrudelError, canSyncPlayState]);

  const handleUpdate = useCallback(() => {
    clearStrudelError();
    editorRef.current?.evaluate();
    setActiveCode(editorRef.current?.getCode() ?? "");
  }, [clearStrudelError]);

  const handleCopy = useCallback(async () => {
    const code = editorRef.current?.getCode() ?? "";
    if (!code) return;
    let success = false;
    try {
      await navigator.clipboard.writeText(code);
      success = true;
    } catch {
      success = fallbackCopyToClipboard(code);
    }
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, []);

  const handleSave = useCallback(async () => {
    if (!id) return;
    const code = editorRef.current?.getCode() ?? "";
    setSaveEnabled(false);
    try {
      await syncSession(id, { code, isPlaying: isPlayingRef.current });
      serverCodeRef.current = code;
      if (historyOpenRef.current) {
        setHistoryRefreshKey((k) => k + 1);
      }
      // "Saved!" feedback for 2 seconds
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      toast.error("Save failed", { description: "You may not have permission to save this session" });
      recalcDirtyState();
    }
  }, [id, serverCodeRef, recalcDirtyState]);

  // Stable: recalcDirtyState depends only on serverCodeRef (stable ref)
  const handleCodeChange = useCallback(() => {
    recalcDirtyState();
  }, [recalcDirtyState]);

  // Stable callback for SSE evaluate (avoids inline arrow in JSX)
  const handleSSEEvaluate = useCallback((code: string) => {
    setActiveCode(code);
  }, []);

  const handleNewSession = useCallback(async () => {
    setCreatingSession(true);
    try {
      const { id } = await createSession();
      window.open(`/sessions/${id}`, "_blank");
    } catch {
      // ignore
    } finally {
      setCreatingSession(false);
    }
  }, []);

  const handleRenameSession = useCallback(
    async (name: string) => {
      if (!id) return;
      const prev = sessionName;
      setSessionName(name);
      try {
        await updateSessionSettings(id, { name });
      } catch {
        setSessionName(prev);
      }
    },
    [id, sessionName],
  );

  // --- History callbacks ---

  const handleHistoryPreview = useCallback(
    (code: string) => {
      if (codeBeforePreviewRef.current === null) {
        codeBeforePreviewRef.current = editorRef.current?.getCode() ?? state.code;
      }
      applyCodeToEditor(code);
    },
    [state.code, applyCodeToEditor],
  );

  const handleHistoryCancelPreview = useCallback(() => {
    if (codeBeforePreviewRef.current !== null) {
      applyCodeToEditor(codeBeforePreviewRef.current);
      codeBeforePreviewRef.current = null;
    }
  }, [applyCodeToEditor]);

  const handleHistoryRevert = useCallback(
    (code: string) => {
      codeBeforePreviewRef.current = null;
      applyCodeToEditor(code);
      syncCode(code);
      setSaveEnabled(false);
      if (historyOpenRef.current) {
        setHistoryRefreshKey((k) => k + 1);
      }
    },
    [syncCode, applyCodeToEditor],
  );

  // --- Upload handlers ---

  const handleUploadStrudel = useCallback(() => {
    strudelInputRef.current?.click();
  }, []);

  const handleUploadMusicxml = useCallback(() => {
    musicxmlInputRef.current?.click();
  }, []);

  const handleStrudelFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      e.target.value = "";
      try {
        const code = await file.text();
        applyCodeToEditor(code);
      } catch (err) {
        setStrudelError(err instanceof Error ? err.message : "Failed to read file");
      }
    },
    [applyCodeToEditor],
  );

  const handleMusicxmlFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      e.target.value = "";
      setConverting(true);
      try {
        const arrayBuffer = await file.arrayBuffer();
        const code = await convertMusicXml(arrayBuffer, file.name);
        applyCodeToEditor(code);
      } catch (err) {
        setStrudelError(err instanceof Error ? err.message : "Conversion failed");
      } finally {
        setConverting(false);
      }
    },
    [applyCodeToEditor],
  );

  // --- Download handlers ---

  const handleDownloadJs = useCallback(() => {
    const code = editorRef.current?.getCode() ?? "";
    if (!code) return;
    const blob = new Blob([code], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const shortId = (id ?? "unknown").split("-")[0];
    const now = new Date();
    const ts =
      now.getFullYear().toString() +
      String(now.getMonth() + 1).padStart(2, "0") +
      String(now.getDate()).padStart(2, "0") +
      String(now.getHours()).padStart(2, "0") +
      String(now.getMinutes()).padStart(2, "0") +
      String(now.getSeconds()).padStart(2, "0");
    a.download = `strudel-${shortId}-${ts}.js`;
    a.click();
    URL.revokeObjectURL(url);
  }, [id]);

  const handleDownloadAudio = useCallback(() => {
    const code = editorRef.current?.getCode() ?? "";
    recorder.startRecording(code);
  }, [recorder]);

  const handleDownloadMusicxml = useCallback(async () => {
    const code = editorRef.current?.getCode() ?? "";
    if (!code) return;
    setConvertingMxl(true);
    try {
      const name = sessionName ?? "Untitled";
      const { blob, warnings } = await convertToMusicXml(code, name);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const shortId = (id ?? "unknown").split("-")[0];
      const now = new Date();
      const ts =
        now.getFullYear().toString() +
        String(now.getMonth() + 1).padStart(2, "0") +
        String(now.getDate()).padStart(2, "0") +
        String(now.getHours()).padStart(2, "0") +
        String(now.getMinutes()).padStart(2, "0") +
        String(now.getSeconds()).padStart(2, "0");
      a.download = `strudel-${shortId}-${ts}.mxl`;
      a.click();
      URL.revokeObjectURL(url);
      if (warnings.length > 0) {
        toast.warning(`MusicXML exported with ${warnings.length} warning(s)`, {
          description: warnings.slice(0, 3).map((w) => w.message).join("; "),
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "MusicXML conversion failed");
    } finally {
      setConvertingMxl(false);
    }
  }, [id, sessionName]);

  const handleStartManualRecording = useCallback(() => {
    manualRecorder.startRecording();
  }, [manualRecorder]);

  // Show manual recorder errors via sonner toast
  useEffect(() => {
    if (manualRecorder.error) {
      toast.error(manualRecorder.error);
      manualRecorder.clearError();
    }
  }, [manualRecorder.error, manualRecorder.clearError]);

  const [skillOpen, setSkillOpen] = useState(false);

  return (
    <div className="flex h-screen flex-col bg-[oklch(0.10_0.015_280)]">
      {/* Audio unlock overlay */}
      {!audioUnlocked && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center cursor-pointer"
          style={{ background: "linear-gradient(135deg, rgba(5, 5, 20, 0.90), rgba(10, 5, 30, 0.90))", backdropFilter: "blur(16px)" }}
          onClick={unlockAudio}
        >
          {/* Ambient glow orbs */}
          <div
            className="absolute top-1/3 left-1/4 w-64 h-64 rounded-full blur-[100px] opacity-15"
            style={{ background: "oklch(0.541 0.281 293)" }}
          />
          <div
            className="absolute bottom-1/3 right-1/4 w-48 h-48 rounded-full blur-[80px] opacity-10"
            style={{ background: "oklch(0.723 0.219 149)" }}
          />

          <div className="relative text-center space-y-8">
            {/* Pulsing audio icon */}
            <div className="relative inline-flex items-center justify-center">
              <div
                className="pulse-ring absolute w-28 h-28 rounded-full border"
                style={{ borderColor: "oklch(0.541 0.281 293 / 30%)" }}
              />
              <div
                className="pulse-ring absolute w-28 h-28 rounded-full border"
                style={{ borderColor: "oklch(0.541 0.281 293 / 20%)", animationDelay: "0.6s" }}
              />
              <div
                className="pulse-ring absolute w-28 h-28 rounded-full border"
                style={{ borderColor: "oklch(0.541 0.281 293 / 15%)", animationDelay: "1.2s" }}
              />
              <div
                className="w-20 h-20 rounded-full flex items-center justify-center transition-transform duration-200 hover:scale-105"
                style={{
                  background: "linear-gradient(135deg, oklch(0.541 0.281 293 / 15%), oklch(0.723 0.219 149 / 10%))",
                  border: "1px solid oklch(0.541 0.281 293 / 25%)",
                  boxShadow: "0 0 24px oklch(0.541 0.281 293 / 15%), 0 8px 32px oklch(0 0 0 / 30%)",
                }}
              >
                <Volume2 className="w-8 h-8 text-[oklch(0.541_0.281_293)]" />
              </div>
            </div>
            <div className="space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-white">Click to Enable Audio</h2>
              <p className="text-sm text-white/35 max-w-xs mx-auto leading-relaxed">
                Your browser requires user interaction to play audio
              </p>
            </div>
          </div>
        </div>
      )}
      {/* Hidden file inputs */}
      <input
        ref={strudelInputRef}
        type="file"
        accept=".js,.txt"
        className="hidden"
        onChange={handleStrudelFile}
      />
      <input
        ref={musicxmlInputRef}
        type="file"
        accept=".xml,.musicxml,.mxl"
        className="hidden"
        onChange={handleMusicxmlFile}
      />

      {/* Toolbar */}
      <div className="strudel-toolbar relative flex items-center gap-1.5 px-4 py-2 backdrop-blur-md border-b border-[oklch(1_0_0_/_6%)]">
        {/* Subtle gradient overlay for depth */}
        <div className="absolute inset-0 bg-gradient-to-r from-[oklch(0.541_0.281_293_/_4%)] via-transparent to-[oklch(0.723_0.219_149_/_3%)] pointer-events-none" />

        {/* Brand mark + title */}
        <div className="relative flex items-center gap-2.5 mr-1">
          <Link to={user ? "/sessions" : "/"} className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-[oklch(0.541_0.281_293_/_12%)] border border-[oklch(0.541_0.281_293_/_20%)] shadow-[0_0_12px_oklch(0.541_0.281_293_/_15%)] transition-all hover:bg-[oklch(0.541_0.281_293_/_20%)] hover:shadow-[0_0_16px_oklch(0.541_0.281_293_/_25%)]" title={user ? "Back to sessions" : "Back to home"}>
            <img src="/logo.webp" alt="StrudelHub" className="w-6 h-6 rounded" />
          </Link>
          <div className="flex flex-col gap-0.5">
            <EditableText
              value={sessionName}
              onCommit={handleRenameSession}
              readOnly={!isOwner}
              className="text-[13px] font-semibold tracking-tight text-white/90 leading-none max-w-[200px]"
              inputClassName="text-[13px] w-48 h-5 py-0"
            />
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-[oklch(0.55_0.02_280)] font-mono leading-none select-all">{id}</span>
              <VisibilityBadge visibility={visibility} size="xs" />
              {agentMode === "review" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[oklch(0.75_0.15_60_/_12%)] border border-[oklch(0.75_0.15_60_/_20%)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider leading-none text-[oklch(0.75_0.15_60)]">
                  <ScanSearch className="h-2.5 w-2.5" />
                  Review
                </span>
              )}
              {publishedPiece?.is_published && isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[oklch(0.723_0.219_149_/_12%)] border border-[oklch(0.723_0.219_149_/_20%)] px-1.5 py-0.5 text-[10px] font-medium text-[oklch(0.723_0.219_149)]">
                  Published
                </span>
              )}
            </div>
          </div>
        </div>

        <Separator orientation="vertical" className="!h-6 opacity-20" />

        <TooltipProvider>
        {/* Primary actions: Playback */}
        <div className="relative flex items-center gap-1 rounded-lg bg-[oklch(1_0_0_/_3%)] px-1.5 py-0.5">
          {isPlaying ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleStop}
              className="bg-[oklch(0.704_0.191_22_/_15%)] text-[oklch(0.704_0.191_22)] hover:bg-[oklch(0.704_0.191_22_/_25%)] border border-[oklch(0.704_0.191_22_/_20%)] shadow-[0_0_10px_oklch(0.704_0.191_22_/_15%)] hover:shadow-[0_0_16px_oklch(0.704_0.191_22_/_25%)] transition-all duration-200"
            >
              <Square className="h-3.5 w-3.5" />
              Stop
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handlePlay}
              className="bg-[oklch(0.723_0.219_149_/_15%)] text-[oklch(0.723_0.219_149)] hover:bg-[oklch(0.723_0.219_149_/_25%)] border border-[oklch(0.723_0.219_149_/_25%)] shadow-[0_0_10px_oklch(0.723_0.219_149_/_15%)] hover:shadow-[0_0_16px_oklch(0.723_0.219_149_/_25%)] transition-all duration-200"
            >
              <Play className="h-3.5 w-3.5" />
              Play
            </Button>
          )}

          <Button variant="ghost" size="sm" onClick={handleUpdate} disabled={!isUpdateDirty} className="transition-all duration-200">
            <RefreshCw className="h-3.5 w-3.5" />
            Update
          </Button>
        </div>

        {/* Manual recording */}
        <div ref={recGroupRef} className="relative flex items-center gap-1 rounded-lg bg-[oklch(1_0_0_/_3%)] px-1.5 py-0.5">
          {manualRecorder.status === "recording" ? (
            <>
              <div className="flex items-center gap-1.5 px-1">
                <div className="relative flex items-center justify-center w-3 h-3">
                  <div className="h-2 w-2 rounded-full bg-[oklch(0.704_0.191_22)] rec-dot-pulse" />
                  <div className="absolute inset-0 rounded-full bg-[oklch(0.704_0.191_22)] animate-ping opacity-30" />
                </div>
                <span className="text-[11px] font-mono text-[oklch(0.704_0.191_22)] tabular-nums leading-none">
                  {formatElapsed(manualRecorder.elapsedSeconds)} / {formatElapsed(manualRecorder.maxDuration)}
                </span>
              </div>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={manualRecorder.stopRecording}
                      className="transition-all duration-200 bg-[oklch(0.704_0.191_22_/_15%)] text-[oklch(0.704_0.191_22)] hover:bg-[oklch(0.704_0.191_22_/_25%)] border border-[oklch(0.704_0.191_22_/_20%)] shadow-[0_0_8px_oklch(0.704_0.191_22_/_10%)]"
                    />
                  }
                >
                  <Square className="h-4 w-4 fill-[oklch(0.704_0.191_22)] text-[oklch(0.704_0.191_22)]" />
                </TooltipTrigger>
                <TooltipContent side="bottom">Stop Recording</TooltipContent>
              </Tooltip>
            </>
          ) : manualRecorder.status === "converting" ? (
            <div className="flex items-center gap-1.5 px-2">
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[oklch(0.704_0.191_22_/_30%)] border-t-[oklch(0.704_0.191_22)]" />
              <span className="text-[11px] text-[oklch(0.65_0.02_280)]">Converting...</span>
            </div>
          ) : (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={handleStartManualRecording}
                    disabled={recorder.isActive || manualRecorder.status === "ready"}
                    className="transition-all duration-200 hover:bg-[oklch(0.704_0.191_22_/_10%)]"
                  />
                }
              >
                <Circle className="h-4 w-4 fill-[oklch(0.704_0.191_22)] text-[oklch(0.704_0.191_22)]" />
              </TooltipTrigger>
              <TooltipContent side="bottom">Record Audio</TooltipContent>
            </Tooltip>
          )}

        </div>

        {/* File actions */}
        <div className="relative flex items-center gap-0.5">
          {canWrite && (
            <Button variant="ghost" size="sm" onClick={handleSave} disabled={!saveEnabled || saved} className="transition-all duration-200">
              {saved ? <Check className="h-3.5 w-3.5 text-[oklch(0.723_0.219_149)]" /> : <Save className="h-3.5 w-3.5" />}
              {saved ? "Saved!" : "Save"}
            </Button>
          )}

          <Button variant="ghost" size="sm" onClick={handleCopy} disabled={copied} className="transition-all duration-200">
            {copied ? <Check className="h-3.5 w-3.5 text-[oklch(0.723_0.219_149)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied!" : "Copy"}
          </Button>
        </div>

        <div className="flex-1" />

        {/* Right zone: Panel toggles + overflow menu + status */}
        <div className="relative flex items-center gap-0.5">
          {/* New Session — icon only */}
          {user && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={handleNewSession}
                    disabled={creatingSession}
                    className="transition-all duration-200"
                  />
                }
              >
                <Plus className="h-4 w-4" />
              </TooltipTrigger>
              <TooltipContent side="bottom">New Session</TooltipContent>
            </Tooltip>
          )}

          {/* AI Skill toggle — icon only */}
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => { setSkillOpen((v) => { const next = !v; if (next) { setHistoryOpen(false); setDraftReviewOpen(false); } return next; }); }}
                  className={`transition-all duration-200 ${skillOpen ? "bg-[oklch(0.541_0.281_293_/_15%)] text-[oklch(0.541_0.281_293)] shadow-[0_0_8px_oklch(0.541_0.281_293_/_10%)]" : ""}`}
                />
              }
            >
              <Bot className="h-4 w-4" />
            </TooltipTrigger>
            <TooltipContent side="bottom">AI Skill</TooltipContent>
          </Tooltip>

          {/* History toggle — icon only */}
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => { setHistoryOpen((v) => { const next = !v; if (next) { setSkillOpen(false); setDraftReviewOpen(false); } return next; }); }}
                  className={`transition-all duration-200 ${historyOpen ? "bg-[oklch(0.541_0.281_293_/_15%)] text-[oklch(0.541_0.281_293)] shadow-[0_0_8px_oklch(0.541_0.281_293_/_10%)]" : ""}`}
                />
              }
            >
              <History className="h-4 w-4" />
            </TooltipTrigger>
            <TooltipContent side="bottom">History</TooltipContent>
          </Tooltip>

          {/* Settings — icon only, owner only */}
          {isOwner && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setSettingsOpen(true)}
                    className="transition-all duration-200"
                  />
                }
              >
                <Settings className="h-4 w-4" />
              </TooltipTrigger>
              <TooltipContent side="bottom">Settings</TooltipContent>
            </Tooltip>
          )}

          {/* Review Draft badge — appears when a draft is pending */}
          {draftCode !== null && !draftReviewOpen && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setDraftReviewOpen(true); setHistoryOpen(false); setSkillOpen(false); }}
              className="text-[oklch(0.75_0.15_60)] hover:bg-[oklch(0.75_0.15_60_/_10%)] border border-[oklch(0.75_0.15_60_/_25%)] animate-pulse"
            >
              <ScanSearch className="h-3.5 w-3.5" />
              Review Draft
            </Button>
          )}

          <Separator orientation="vertical" className="!h-5 opacity-15" />

          {/* Overflow menu — Upload, Download */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon-sm" className="transition-all duration-200" title="More actions" />}
            >
              <EllipsisVertical className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleUploadStrudel} disabled={converting}>
                <Upload className="h-4 w-4" />
                {converting ? "Converting..." : "Upload Strudel Code"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleUploadMusicxml} disabled={converting}>
                <Upload className="h-4 w-4" />
                Upload MusicXML
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleDownloadJs}>
                <Download className="h-4 w-4" />
                Download Code (.js)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDownloadMusicxml} disabled={convertingMxl}>
                <Download className="h-4 w-4" />
                {convertingMxl ? "Exporting..." : "Download MusicXML (.mxl)"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDownloadAudio} disabled={recorder.isActive || manualRecorder.isActive}>
                <Download className="h-4 w-4" />
                Download Audio (.mp3)
              </DropdownMenuItem>
              {isOwner && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => {
                    setPublishCodeSnapshot(editorRef.current?.getCode() ?? "");
                    setPublishDialogOpen(true);
                  }}>
                    <Globe className="h-4 w-4" />
                    {publishedPiece?.is_published ? "Update Published Piece" : "Publish to Gallery"}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <Separator orientation="vertical" className="!h-5 opacity-15" />

          {/* Connection status — compact */}
          <div className="relative flex items-center gap-1.5 px-2">
            <div className="relative">
              <div
                className={`h-2 w-2 rounded-full transition-colors duration-300 ${
                  status === "connected"
                    ? "bg-[oklch(0.723_0.219_149)]"
                    : status === "reconnecting"
                      ? "bg-[oklch(0.795_0.184_86)] status-pulse"
                      : "bg-[oklch(0.704_0.191_22)]"
                }`}
              />
              {status === "connected" && (
                <div className="absolute inset-0 rounded-full bg-[oklch(0.723_0.219_149)] animate-ping opacity-30" />
              )}
            </div>
            <span className="text-[11px] font-medium text-[oklch(0.65_0.02_280)] capitalize tracking-wide">
              {status}
            </span>
          </div>
        </div>
        </TooltipProvider>
      </div>

      {/* Editor + History */}
      <div className="flex flex-1 overflow-hidden">
        <div className="relative flex-1 overflow-hidden">
          {ready ? (
            <StrudelEditor
              ref={editorRef}
              code={state.code}
              isPlaying={state.isPlaying}
              onCodeChange={handleCodeChange}
              onError={handleStrudelError}
              onSSEEvaluate={handleSSEEvaluate}
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-white/60" />
            </div>
          )}

          {/* Error bar — absolutely positioned at bottom of editor */}
          {strudelError && (
            <div className="absolute bottom-0 left-0 right-0 z-10">
              <ErrorBar
                message={strudelError}
                onDismiss={clearStrudelError}
              />
            </div>
          )}
        </div>

        {id && (
          <div
            className={`transition-[width,opacity] duration-200 ease-out overflow-hidden ${
              historyOpen ? "w-72 opacity-100" : "w-0 opacity-0"
            }`}
          >
            <HistoryPanel
              sessionId={id}
              refreshKey={historyRefreshKey}
              onPreview={handleHistoryPreview}
              onCancelPreview={handleHistoryCancelPreview}
              onRevert={handleHistoryRevert}
            />
          </div>
        )}

        <div
          className={`transition-[width,opacity] duration-200 ease-out overflow-hidden ${
            skillOpen ? "w-[32rem] opacity-100" : "w-0 opacity-0"
          }`}
        >
          <SkillPanel />
        </div>

        {/* Draft review panel */}
        {draftCode !== null && (
          <div
            className={`transition-[width,opacity] duration-200 ease-out overflow-hidden ${
              draftReviewOpen ? "w-1/2 opacity-100" : "w-0 opacity-0"
            }`}
          >
            <DraftReviewPanel
              onOpenChange={setDraftReviewOpen}
              currentCode={state.code}
              draftCode={draftCode}
              draftCreatedAt={draftCreatedAt}
              onAccept={handleAcceptDraft}
              onDecline={handleDeclineDraft}
            />
          </div>
        )}
      </div>

      {/* Recording toast */}
      <RecordingToast
        status={recorder.status}
        progress={recorder.progress}
        label={recorder.label}
        error={recorder.error}
        onCancel={recorder.cancelRecording}
        onClearError={recorder.clearError}
      />

      {/* Manual recording ready popup — fixed, anchored below the record button group */}
      {manualRecorder.status === "ready" && recGroupRef.current && (() => {
        const rect = recGroupRef.current.getBoundingClientRect();
        return (
          <div
            className="fixed z-50 flex items-center gap-2 rounded-xl px-3 py-2 backdrop-blur-md border animate-in slide-in-from-top-2 fade-in duration-200"
            style={{
              top: rect.bottom + 8,
              left: rect.left + rect.width / 2,
              transform: "translateX(-50%)",
              background: "linear-gradient(135deg, oklch(0.15 0.02 280 / 90%), oklch(0.13 0.015 280 / 95%))",
              borderColor: "oklch(0.541 0.281 293 / 15%)",
              boxShadow: "0 8px 32px oklch(0 0 0 / 50%), 0 0 16px oklch(0.541 0.281 293 / 8%)",
            }}
          >
            <span className="text-[12px] font-medium text-[oklch(0.93_0.01_280)] whitespace-nowrap">Recording ready</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={manualRecorder.dismissRecording}
              className="h-7 px-2 text-[11px] text-[oklch(0.65_0.02_280)] hover:text-white transition-all duration-200"
            >
              Discard
            </Button>
            <Button
              size="sm"
              onClick={manualRecorder.downloadRecording}
              className="h-7 px-3 text-[11px] bg-[oklch(0.723_0.219_149_/_15%)] text-[oklch(0.723_0.219_149)] hover:bg-[oklch(0.723_0.219_149_/_25%)] border border-[oklch(0.723_0.219_149_/_25%)] transition-all duration-200"
            >
              <Download className="h-3 w-3" />
              Download
            </Button>
          </div>
        );
      })()}

      {/* Publish dialog */}
      {isOwner && (
        <PublishDialog
          open={publishDialogOpen}
          onOpenChange={setPublishDialogOpen}
          sessionId={id!}
          sessionCode={publishCodeSnapshot}
          existingPiece={publishedPiece}
          isDirty={saveEnabled}
          onSave={handleSave}
          onPublished={(piece) => {
            setPublishedPiece(piece);
            toast.success(publishedPiece?.is_published ? "Piece updated!" : "Published to gallery!");
          }}
          onUnpublished={() => {
            setPublishedPiece((prev) =>
              prev ? { ...prev, is_published: false } : null
            );
            toast.success("Piece unpublished");
          }}
        />
      )}


      {/* Session settings sheet */}
      {isOwner && id && (
        <SessionSettingsSheet
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          sessionId={id}
          initialName={sessionName}
          initialVisibility={visibility}
          initialAgentMode={agentMode}
          onSaved={handleSettingsSaved}
        />
      )}
    </div>
  );
}
