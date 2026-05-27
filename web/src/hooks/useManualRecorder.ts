import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import {
  installCapture,
  stopCapture,
  uninstallCapture,
} from "@/lib/audio-recorder/main-page-capture";
import { encodeWAV } from "@/lib/audio-recorder/wav-encoder";
import { convertWebmToMp3 } from "@/lib/audio-recorder/mp3-converter";

export type ManualRecorderStatus = "idle" | "recording" | "converting" | "ready";

const MAX_DURATION_SEC = 600; // 10 minutes

interface ManualRecorderState {
  status: ManualRecorderStatus;
  elapsedSeconds: number;
  error: string | null;
  recordedUrl: string | null;
  recordedFilename: string | null;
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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function useManualRecorder(sessionId: string | undefined) {
  const [state, setState] = useState<ManualRecorderState>({
    status: "idle",
    elapsedSeconds: 0,
    error: null,
    recordedUrl: null,
    recordedFilename: null,
  });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const capTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stoppingRef = useRef(false);
  const mountedRef = useRef(true);
  const recordedUrlRef = useRef<string | null>(null);

  const cleanup = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (capTimeoutRef.current) {
      clearTimeout(capTimeoutRef.current);
      capTimeoutRef.current = null;
    }
    uninstallCapture();
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanup();
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = null;
      }
    };
  }, [cleanup]);

  const stopRecording = useCallback(async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (capTimeoutRef.current) {
      clearTimeout(capTimeoutRef.current);
      capTimeoutRef.current = null;
    }

    const pcm = stopCapture();

    if (!pcm || pcm.left.length === 0) {
      if (mountedRef.current) {
        setState({ status: "idle", elapsedSeconds: 0, error: "No audio was captured — play audio while recording", recordedUrl: null, recordedFilename: null });
      }
      stoppingRef.current = false;
      return;
    }

    if (mountedRef.current) {
      setState((prev) => ({ ...prev, status: "converting" }));
    }

    try {
      const wavBlob = encodeWAV([pcm.left, pcm.right], pcm.sampleRate);
      let finalBlob: Blob;
      let ext: string;

      try {
        const dataUrl = await blobToDataUrl(wavBlob);
        finalBlob = await convertWebmToMp3(dataUrl);
        ext = "mp3";
      } catch {
        // MP3 conversion failed — fall back to WAV
        finalBlob = wavBlob;
        ext = "wav";
      }

      // Revoke previous URL if any
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }

      const url = URL.createObjectURL(finalBlob);
      recordedUrlRef.current = url;
      const filename = makeFilename(sessionId ?? "unknown", ext);

      if (mountedRef.current) {
        setState({ status: "ready", elapsedSeconds: 0, error: null, recordedUrl: url, recordedFilename: filename });
      }
    } catch (err) {
      if (mountedRef.current) {
        setState({
          status: "idle",
          elapsedSeconds: 0,
          error: err instanceof Error ? err.message : "Recording failed",
          recordedUrl: null,
          recordedFilename: null,
        });
      }
    } finally {
      stoppingRef.current = false;
    }
  }, [sessionId]);

  const downloadRecording = useCallback(() => {
    if (!state.recordedUrl || !state.recordedFilename) return;
    const a = document.createElement("a");
    a.href = state.recordedUrl;
    a.download = state.recordedFilename;
    a.click();
    // Clean up after download
    setTimeout(() => {
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = null;
      }
      setState({ status: "idle", elapsedSeconds: 0, error: null, recordedUrl: null, recordedFilename: null });
    }, 500);
  }, [state.recordedUrl, state.recordedFilename]);

  const dismissRecording = useCallback(() => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setState({ status: "idle", elapsedSeconds: 0, error: null, recordedUrl: null, recordedFilename: null });
  }, []);

  const startRecording = useCallback(() => {
    if (state.status !== "idle") return;

    // Dismiss previous recording
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }

    const error = installCapture();
    if (error) {
      setState({ status: "idle", elapsedSeconds: 0, error, recordedUrl: null, recordedFilename: null });
      return;
    }

    setState({ status: "recording", elapsedSeconds: 0, error: null, recordedUrl: null, recordedFilename: null });

    const startTime = Date.now();
    intervalRef.current = setInterval(() => {
      if (mountedRef.current) {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        setState((prev) => ({ ...prev, elapsedSeconds: elapsed }));
      }
    }, 500);

    capTimeoutRef.current = setTimeout(() => {
      stopRecording();
    }, MAX_DURATION_SEC * 1000);
  }, [state.status, stopRecording]);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  return useMemo(
    () => ({
      status: state.status,
      elapsedSeconds: state.elapsedSeconds,
      maxDuration: MAX_DURATION_SEC,
      error: state.error,
      isActive: state.status !== "idle",
      recordedUrl: state.recordedUrl,
      recordedFilename: state.recordedFilename,
      startRecording,
      stopRecording,
      downloadRecording,
      dismissRecording,
      clearError,
    }),
    [state.status, state.elapsedSeconds, state.error, state.recordedUrl, state.recordedFilename, startRecording, stopRecording, downloadRecording, dismissRecording, clearError],
  );
}
