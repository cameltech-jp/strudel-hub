import { useEffect, useRef, useCallback, useState } from "react";
import { getSSEUrl } from "@/lib/api";
import type { SessionState, SSEEvent } from "@/types/session";

type SSEStatus = "connecting" | "connected" | "reconnecting" | "disconnected";

export function useSSE(
  sessionId: string | undefined,
  onMessage: (state: SessionState) => void,
  onDeleted?: () => void,
  onDraft?: (draftCode: string | null, draftCreatedAt: string | null) => void,
) {
  const [status, setStatus] = useState<SSEStatus>("disconnected");
  const esRef = useRef<EventSource | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const onDeletedRef = useRef(onDeleted);
  onDeletedRef.current = onDeleted;
  const onDraftRef = useRef(onDraft);
  onDraftRef.current = onDraft;
  const isDeletedRef = useRef(false);

  const connect = useCallback(() => {
    if (!sessionId || isDeletedRef.current) return;

    // Cancel any pending reconnect
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }

    setStatus("connecting");
    const es = new EventSource(getSSEUrl(sessionId));
    esRef.current = es;

    es.onopen = () => setStatus("connected");

    es.onmessage = (event) => {
      try {
        const raw: SSEEvent = JSON.parse(event.data);

        // Handle typed events
        if (raw.type === "deleted") {
          isDeletedRef.current = true;
          es.close();
          esRef.current = null;
          setStatus("disconnected");
          onDeletedRef.current?.();
          return;
        }

        if (raw.type === "draft") {
          onDraftRef.current?.(raw.draftCode, raw.draftCreatedAt);
          return;
        }

        if (raw.type === "update") {
          onMessageRef.current({ code: raw.code, isPlaying: raw.isPlaying });
          return;
        }

        // Backward compatibility: no type field — treat as update
        // (handles legacy events during rolling deploys)
        const legacy = raw as unknown as SessionState & { deleted?: boolean };
        if (legacy.deleted) {
          isDeletedRef.current = true;
          es.close();
          esRef.current = null;
          setStatus("disconnected");
          onDeletedRef.current?.();
          return;
        }
        onMessageRef.current(legacy);
      } catch {
        // Ignore keepalive comments or malformed data
      }
    };

    es.onerror = () => {
      if (isDeletedRef.current) return;
      setStatus("reconnecting");
      es.close();
      esRef.current = null;
      reconnectTimer.current = setTimeout(connect, 2000);
    };
  }, [sessionId]);

  useEffect(() => {
    isDeletedRef.current = false;
    connect();
    return () => {
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
      esRef.current?.close();
      esRef.current = null;
      setStatus("disconnected");
    };
  }, [connect]);

  return { status };
}
