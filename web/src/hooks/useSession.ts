import { useState, useCallback, useRef } from "react";
import { useSSE } from "@/hooks/useSSE";
import { syncSession } from "@/lib/api";
import type { SessionState } from "@/types/session";

export function useSession(
  sessionId: string | undefined,
  onDeleted?: () => void,
  initialAudioUnlocked = false,
) {
  const [state, setState] = useState<SessionState>({
    code: "",
    isPlaying: false,
  });
  const [ready, setReady] = useState(false);
  // serverCode tracks the last code known on the server (for Save button state)
  const serverCodeRef = useRef<string>("");
  const [audioUnlocked, setAudioUnlocked] = useState(initialAudioUnlocked);
  const pendingState = useRef<SessionState | null>(null);
  // Increments on every SSE code change so consumers can react
  const [sseCodeVersion, setSSECodeVersion] = useState(0);
  // Ref for isPlaying so syncCode doesn't need it as a dep
  const isPlayingRef = useRef(state.isPlaying);
  isPlayingRef.current = state.isPlaying;

  // Track previous SSE code so we can detect changes outside the updater
  const prevSSECodeRef = useRef("");

  // --- Draft state ---
  const [draftCode, setDraftCode] = useState<string | null>(null);
  const [draftCreatedAt, setDraftCreatedAt] = useState<string | null>(null);

  const onSSEMessage = useCallback(
    (incoming: SessionState) => {
      const code = incoming.code || "";
      const normalized = { ...incoming, code };

      // Always buffer the latest state
      pendingState.current = normalized;

      setReady(true);

      // Detect code change via ref (keeps setState updater pure)
      const codeChanged = code !== prevSSECodeRef.current;
      if (codeChanged) {
        prevSSECodeRef.current = code;
        serverCodeRef.current = code;
        setSSECodeVersion((v) => v + 1);
      }

      setState(normalized);
    },
    [],
  );

  const onDraft = useCallback(
    (code: string | null, createdAt: string | null) => {
      setDraftCode(code);
      setDraftCreatedAt(createdAt);
    },
    [],
  );

  const { status } = useSSE(sessionId, onSSEMessage, onDeleted, onDraft);

  const unlockAudio = useCallback(() => {
    setAudioUnlocked(true);
    if (pendingState.current) {
      setState(pendingState.current);
      pendingState.current = null;
    }
  }, []);

  const syncCode = useCallback(
    async (code: string) => {
      if (!sessionId) return;
      serverCodeRef.current = code;
      setState((prev) => ({ ...prev, code }));
      await syncSession(sessionId, { code, isPlaying: isPlayingRef.current });
    },
    [sessionId],
  );

  const syncPlaying = useCallback(
    async (isPlaying: boolean) => {
      if (!sessionId) return;
      setState((prev) => ({ ...prev, isPlaying }));
      await syncSession(sessionId, { isPlaying });
    },
    [sessionId],
  );

  return {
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
  };
}
