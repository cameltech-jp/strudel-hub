import {
  useRef,
  useState,
  useEffect,
  useCallback,
  forwardRef,
  useImperativeHandle,
  memo,
} from "react";

const STRUDEL_REPL_SRC = "https://unpkg.com/@strudel/repl@1.3.0";

let strudelPromise: Promise<void> | null = null;

function loadStrudelRepl(): Promise<void> {
  if (strudelPromise) return strudelPromise;
  if (document.querySelector(`script[src="${STRUDEL_REPL_SRC}"]`)) {
    strudelPromise = Promise.resolve();
    return strudelPromise;
  }
  strudelPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = STRUDEL_REPL_SRC;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Strudel REPL"));
    document.head.appendChild(script);
  });
  return strudelPromise;
}

interface StrudelEditorProps {
  code: string;
  isPlaying: boolean;
  onCodeChange?: () => void;
  onError?: (message: string) => void;
  /** Called when SSE triggers evaluate (so parent can update activeCode) */
  onSSEEvaluate?: (code: string) => void;
}

export interface StrudelEditorHandle {
  setCode: (code: string) => void;
  evaluate: () => void;
  stop: () => void;
  getCode: () => string;
  isSchedulerPlaying: () => boolean;
}

export const StrudelEditor = memo(
  forwardRef<StrudelEditorHandle, StrudelEditorProps>(
    function StrudelEditor({ code, isPlaying, onCodeChange, onError, onSSEEvaluate }, ref) {
      const containerRef = useRef<HTMLDivElement>(null);
      const editorElRef = useRef<StrudelEditorElement | null>(null);
      const settingFromSSE = useRef(false);
      const lastAppliedCode = useRef("");
      const editorReady = useRef(false);
      const [scriptLoaded, setScriptLoaded] = useState(false);
      const onCodeChangeRef = useRef(onCodeChange);
      onCodeChangeRef.current = onCodeChange;
      const onErrorRef = useRef(onError);
      onErrorRef.current = onError;
      const onSSEEvaluateRef = useRef(onSSEEvaluate);
      onSSEEvaluateRef.current = onSSEEvaluate;
      // Track previous play state for change detection (mirrors original's lastState)
      const prevIsPlayingRef = useRef(false);
      // Track retry timeouts from attachChangeListener so we can cancel on unmount
      const retryTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

      // Load the Strudel REPL script on demand
      useEffect(() => {
        let cancelled = false;
        loadStrudelRepl().then(() => {
          if (!cancelled) setScriptLoaded(true);
        });
        return () => { cancelled = true; };
      }, []);

      // Expose imperative API
      useImperativeHandle(ref, () => ({
        setCode: (newCode: string) => {
          const el = editorElRef.current;
          if (el?.editor) {
            settingFromSSE.current = true;
            try {
              el.editor.setCode(newCode);
            } finally {
              settingFromSSE.current = false;
            }
          }
        },
        evaluate: () => {
          const el = editorElRef.current;
          if (!el?.editor) return;
          try {
            const result = el.editor.evaluate() as unknown;
            if (result && typeof (result as Promise<unknown>).catch === "function") {
              (result as Promise<unknown>).catch((err: unknown) => {
                onErrorRef.current?.(err instanceof Error ? err.message : String(err));
              });
            }
          } catch (err) {
            onErrorRef.current?.(err instanceof Error ? err.message : String(err));
          }
        },
        stop: () => {
          editorElRef.current?.editor?.stop();
        },
        getCode: () => {
          // Read directly from CodeMirror state (matches original's currentCode tracking)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const view = editorElRef.current?.editor?.editor as any;
          if (view?.state?.doc) {
            return view.state.doc.toString();
          }
          return lastAppliedCode.current;
        },
        isSchedulerPlaying: () => {
          return editorElRef.current?.editor?.repl?.scheduler?.started ?? false;
        },
      }));

      // Listen for strudel.log custom events (evaluation errors)
      useEffect(() => {
        function handleStrudelLog(event: Event) {
          const detail = (event as CustomEvent<{ message: string; type?: string }>).detail;
          if (!detail?.message) return;
          const isError = detail.type === "error" || /\berror[:\s]/i.test(detail.message);
          if (isError) {
            onErrorRef.current?.(detail.message);
          }
        }

        document.addEventListener("strudel.log", handleStrudelLog);
        return () => document.removeEventListener("strudel.log", handleStrudelLog);
      }, []);

      /**
       * Attach a CodeMirror change listener. Ported from the original implementation:
       * 1. Try to dynamically append an updateListener extension via StateEffect.appendConfig
       * 2. Fallback: poll view.state.doc.toString() every 300ms
       */
      function attachChangeListener(el: StrudelEditorElement) {
        const strudelMirror = el.editor;
        if (!strudelMirror) {
          const t = setTimeout(() => attachChangeListener(el), 200);
          retryTimers.current.push(t);
          return;
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const view = strudelMirror.editor as any;
        if (!view || !view.state) {
          const t = setTimeout(() => attachChangeListener(el), 200);
          retryTimers.current.push(t);
          return;
        }

        // Try to dynamically append an updateListener extension via StateEffect.appendConfig
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const EV = (view as any).constructor;
          if (EV?.updateListener) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const listener = EV.updateListener.of((update: any) => {
              if (!update.docChanged) return;
              if (settingFromSSE.current) return;
              onCodeChangeRef.current?.();
            });
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const stateProto = Object.getPrototypeOf(view.state);
            const SE = stateProto?.constructor?.StateEffect;
            if (SE?.appendConfig) {
              view.dispatch({ effects: SE.appendConfig.of(listener) });
              return;
            }
          }
        } catch {
          // Fall through to polling
        }

        // Fallback: poll the document for changes every 300ms
        let lastDoc: string = view.state.doc.toString();
        const changePoll = setInterval(() => {
          if (!view.state) return;
          const current: string = view.state.doc.toString();
          if (current !== lastDoc) {
            lastDoc = current;
            if (!settingFromSSE.current) {
              onCodeChangeRef.current?.();
            }
          }
        }, 300);

        (el as unknown as Record<string, unknown>)._changePoll = changePoll;
      }

      // Mount <strudel-editor> element and inject styles (once script is loaded)
      useEffect(() => {
        const container = containerRef.current;
        if (!container || !scriptLoaded) return;

        // Inject styles once into the container
        if (!container.querySelector('style[data-strudel-css]')) {
          const style = document.createElement('style');
          style.setAttribute('data-strudel-css', '');
          style.textContent = `
            [data-strudel-container] { display:flex; flex-direction:column; position:relative; }
            [data-strudel-container] strudel-editor { display:none !important; }
            [data-strudel-container] > * { flex:1; height:100% !important; max-width:100% !important; }
            [data-strudel-container] > style { flex:none !important; height:auto !important; }
            .cm-editor { height:100% !important; font-size:14px !important; background:oklch(0.12 0.008 285) !important; }
            .cm-editor .cm-scroller { flex:1 !important; height:100% !important; overflow-y:auto !important; }
          `;
          container.appendChild(style);
        }
        container.setAttribute('data-strudel-container', '');

        const el = document.createElement("strudel-editor") as StrudelEditorElement;
        el.innerHTML = `<!-- ${code} -->`;
        container.appendChild(el);
        editorElRef.current = el;
        lastAppliedCode.current = code;

        // Wait for editor to initialize, then attach change listener
        const poll = setInterval(() => {
          if (el.editor) {
            clearInterval(poll);
            editorReady.current = true;

            // Attach change listener after a short delay for full initialization.
            // Mirrors the original: setTimeout(attachChangeListener, 500)
            const t = setTimeout(() => attachChangeListener(el), 500);
            retryTimers.current.push(t);
          }
        }, 100);

        return () => {
          clearInterval(poll);
          // Cancel all pending retry timeouts
          for (const t of retryTimers.current) {
            clearTimeout(t);
          }
          retryTimers.current = [];
          const changePoll = (el as unknown as Record<string, unknown>)._changePoll as number | undefined;
          if (changePoll) clearInterval(changePoll);
          el.editor?.stop();
          el.remove();
          editorElRef.current = null;
          editorReady.current = false;
        };
        // Mount once the script is loaded
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [scriptLoaded]);

      // Apply SSE state updates (mirrors original applyState logic exactly).
      // Uses prevIsPlayingRef to detect play state *changes*, matching the
      // original's lastState tracking pattern.
      useEffect(() => {
        const el = editorElRef.current;
        if (!el?.editor || !editorReady.current) return;

        const codeChanged = code !== lastAppliedCode.current;
        const playChanged = isPlaying !== prevIsPlayingRef.current;

        // On code change: update editor (safe without audio)
        if (codeChanged) {
          settingFromSSE.current = true;
          try {
            el.editor.setCode(code);
          } finally {
            settingFromSSE.current = false;
          }
          lastAppliedCode.current = code;
        }

        // Start playback if: code changed while playing, or play was just triggered
        if ((codeChanged && isPlaying) || (playChanged && isPlaying)) {
          el.editor.evaluate();
          onSSEEvaluateRef.current?.(code);
        }

        // Stop playback
        if (playChanged && !isPlaying) {
          el.editor.stop();
        }

        // Update previous state (mirrors original's `lastState = state` at end)
        prevIsPlayingRef.current = isPlaying;
      }, [code, isPlaying]);

      // Stable ref callback — avoids inline function that would run on every render
      const setContainerRef = useCallback((node: HTMLDivElement | null) => {
        containerRef.current = node;
      }, []);

      return (
        <div
          className="h-full overflow-hidden"
          ref={setContainerRef}
        />
      );
    },
  ),
);
