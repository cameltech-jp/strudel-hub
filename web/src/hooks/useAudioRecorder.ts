import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { extractSounds, buildPreloadCode } from "@/lib/audio-recorder/sound-extraction";
import { parseDurationFromCode } from "@/lib/audio-recorder/duration-parser";
import { convertWebmToMp3 } from "@/lib/audio-recorder/mp3-converter";

export type RecorderStatus = "idle" | "preloading" | "recording" | "converting";

interface RecorderState {
  status: RecorderStatus;
  progress: number;
  label: string;
  error: string | null;
}

function makeFilename(sessionId: string, ext: string): string {
  const shortId = sessionId.split("-")[0];
  const now = new Date();
  const ts =
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0") +
    String(now.getHours()).padStart(2, "0") +
    String(now.getMinutes()).padStart(2, "0") +
    String(now.getSeconds()).padStart(2, "0");
  return `strudel-${shortId}-${ts}.${ext}`;
}

function createRecorderIframe(): HTMLIFrameElement {
  const iframe = document.createElement("iframe");
  iframe.src = "/api/recorder";
  iframe.style.cssText =
    "position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;border:none";
  iframe.setAttribute("allow", "autoplay");
  document.body.appendChild(iframe);
  return iframe;
}

const LOADING_KEYWORDS = ["load", "sample"];

export function useAudioRecorder(sessionId: string | undefined) {
  const [state, setState] = useState<RecorderState>({
    status: "idle",
    progress: 0,
    label: "",
    error: null,
  });

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const isRecordingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const preloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const preloadLastActivityRef = useRef(0);
  const codeRef = useRef("");
  const durationRef = useRef(30);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setError = useCallback((error: string) => {
    setState({ status: "idle", progress: 0, label: "", error });
  }, []);

  const setIdle = useCallback(() => {
    setState({ status: "idle", progress: 0, label: "", error: null });
  }, []);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (preloadTimerRef.current) {
      clearTimeout(preloadTimerRef.current);
      preloadTimerRef.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (iframeRef.current) {
      iframeRef.current.remove();
      iframeRef.current = null;
    }
    isRecordingRef.current = false;
  }, []);

  const finishRecording = useCallback(() => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: "stop" }, "*");
    }
    setState({ status: "converting", progress: 90, label: "Finalizing...", error: null });
  }, []);

  const beginRecordingTimer = useCallback(
    (durationSec: number) => {
      setState({ status: "recording", progress: 0, label: "Downloading audio...", error: null });
      const startMs = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startMs) / 1000);
        const pct = Math.min(100, (elapsed / durationSec) * 100);
        setState((prev) => ({ ...prev, progress: pct }));
        if (elapsed >= durationSec) {
          finishRecording();
        }
      }, 300);
    },
    [finishRecording],
  );

  const startFreshRecording = useCallback(
    (code: string, duration: number) => {
      isRecordingRef.current = true;
      setState({ status: "recording", progress: 0, label: "Preparing download...", error: null });
      iframeRef.current = createRecorderIframe();
      iframeRef.current.addEventListener("load", () => {
        if (iframeRef.current?.contentWindow) {
          iframeRef.current.contentWindow.postMessage(
            { type: "evaluate", code },
            "*",
          );
        }
      });
      // Store for later use
      codeRef.current = code;
      durationRef.current = duration;
    },
    [],
  );

  const finishPreload = useCallback(() => {
    if (!iframeRef.current) return;
    const code = codeRef.current;
    const duration = durationRef.current;

    // Cancel preload iframe
    if (iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: "cancel" }, "*");
    }
    iframeRef.current.remove();
    iframeRef.current = null;

    // Create fresh recording iframe — samples load from cache
    startFreshRecording(code, duration);
  }, [startFreshRecording]);

  const startPreloadWatch = useCallback(() => {
    preloadLastActivityRef.current = Date.now();

    function poll() {
      if (!iframeRef.current) return;
      if (Date.now() - preloadLastActivityRef.current > 2000) {
        finishPreload();
      } else {
        preloadTimerRef.current = setTimeout(poll, 500);
      }
    }

    preloadTimerRef.current = setTimeout(poll, 3000);
  }, [finishPreload]);

  // postMessage handler
  useEffect(() => {
    function handleMessage(e: MessageEvent) {
      // Console messages from preload iframe
      if (e.data.type === "console" && !isRecordingRef.current && iframeRef.current) {
        const text = (e.data.text || "").toLowerCase();
        if (
          LOADING_KEYWORDS.some((kw) => text.includes(kw)) &&
          !text.includes("not found")
        ) {
          preloadLastActivityRef.current = Date.now();
        }
        return;
      }

      // Preload iframe ready — start watching
      if (e.data.type === "rec-ready" && !isRecordingRef.current && iframeRef.current) {
        startPreloadWatch();
        return;
      }

      // Recording iframe ready — start timer
      if (e.data.type === "rec-ready" && isRecordingRef.current && iframeRef.current) {
        beginRecordingTimer(durationRef.current);
        return;
      }

      // Recording done — convert to MP3 and download
      if (e.data.type === "rec-done") {
        const iframe = iframeRef.current;
        if (iframe) {
          iframe.remove();
          iframeRef.current = null;
        }

        if (e.data.dataUrl) {
          setState({ status: "converting", progress: 90, label: "Converting to MP3...", error: null });
          convertWebmToMp3(e.data.dataUrl)
            .then((mp3Blob) => {
              setState({ status: "converting", progress: 100, label: "Converting to MP3...", error: null });
              const url = URL.createObjectURL(mp3Blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = makeFilename(sessionId ?? "unknown", "mp3");
              a.click();
              URL.revokeObjectURL(url);
              setIdle();
            })
            .catch((err) => {
              console.error("MP3 conversion failed:", err);
              setError(err instanceof Error ? err.message : "MP3 conversion failed");
            });
        } else {
          setError("Recording failed — no audio captured");
        }
        return;
      }

      // Recording cancelled
      if (e.data.type === "rec-cancelled") {
        if (iframeRef.current) {
          iframeRef.current.remove();
          iframeRef.current = null;
        }
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [sessionId, startPreloadWatch, beginRecordingTimer, setError, setIdle]);

  // Cleanup on unmount
  useEffect(() => cleanup, [cleanup]);

  const startRecording = useCallback(
    (code: string) => {
      if (state.status !== "idle") return;
      if (!code.trim()) {
        setError("No code to record");
        return;
      }

      const duration = parseDurationFromCode(code);
      const cappedDuration = Math.max(5, Math.min(duration, 300));
      codeRef.current = code;
      durationRef.current = cappedDuration;

      const { sounds, banks } = extractSounds(code);
      const preloadCode = buildPreloadCode(sounds, banks);

      if (preloadCode) {
        // Pass 1: preload samples
        isRecordingRef.current = false;
        setState({ status: "preloading", progress: 0, label: "Loading samples...", error: null });
        iframeRef.current = createRecorderIframe();
        iframeRef.current.addEventListener("load", () => {
          if (iframeRef.current?.contentWindow) {
            iframeRef.current.contentWindow.postMessage(
              { type: "evaluate", code: preloadCode },
              "*",
            );
          }
        });

        // Safety timeout for preload phase
        timeoutRef.current = setTimeout(() => {
          if (iframeRef.current && !isRecordingRef.current) {
            cleanup();
            setError("Sample loading timed out");
          }
        }, 30000);
      } else {
        // No samples — record directly
        startFreshRecording(code, cappedDuration);
      }
    },
    [state.status, startFreshRecording, cleanup, setError],
  );

  const cancelRecording = useCallback(() => {
    if (state.status === "idle") return;
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: "cancel" }, "*");
    }
    cleanup();
    setIdle();
  }, [state.status, cleanup, setIdle]);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  return useMemo(() => ({
    status: state.status,
    progress: state.progress,
    label: state.label,
    error: state.error,
    isActive: state.status !== "idle",
    startRecording,
    cancelRecording,
    clearError,
  }), [state.status, state.progress, state.label, state.error, startRecording, cancelRecording, clearError]);
}
