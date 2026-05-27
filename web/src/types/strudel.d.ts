declare namespace JSX {
  interface IntrinsicElements {
    "strudel-editor": React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement> & {
        ref?: React.Ref<StrudelEditorElement>;
      },
      HTMLElement
    >;
  }
}

// The <strudel-editor> web component exposes a StrudelMirror instance at .editor,
// which wraps a CodeMirror 6 EditorView at .editor.editor.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface CodeMirrorView {
  state: {
    doc: { toString(): string };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    constructor?: any;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  dispatch(tr: any): void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor?: any;
}

interface StrudelMirror {
  setCode(code: string): void;
  evaluate(): unknown;
  stop(): void;
  getCode?(): string;
  editor?: CodeMirrorView;
  repl?: {
    scheduler?: { started: boolean };
  };
}

interface StrudelEditorElement extends HTMLElement {
  editor?: StrudelMirror;
}
