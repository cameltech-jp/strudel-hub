/**
 * Shared types for the Strudel → MusicXML converter.
 */

// ── Warnings ──────────────────────────────────────────────────────────────

export interface Warning {
  message: string;
}

// ── Mini-notation AST ─────────────────────────────────────────────────────

export type MiniNode =
  | MiniNoteNode
  | MiniRestNode
  | MiniChordNode
  | MiniSequenceNode
  | MiniAlternateNode;

export interface MiniNoteNode {
  kind: "note";
  value: string; // "c4", "bb3", "bd", etc.
  weight: number;
  speed: number; // *N → N, /N → 1/N, default 1
}

export interface MiniRestNode {
  kind: "rest";
  weight: number;
}

export interface MiniChordNode {
  kind: "chord";
  members: string[]; // ["c4", "e4", "g4"]
  weight: number;
  speed: number;
}

export interface MiniSequenceNode {
  kind: "sequence";
  children: MiniNode[];
  weight: number;
  speed: number;
}

export interface MiniAlternateNode {
  kind: "alternate";
  choices: MiniNode[];
  weight: number;
}

// ── Strudel source-level declarations ─────────────────────────────────────

export interface VoiceDecl {
  varName: string;
  type: "note" | "s"; // note()/n() = pitched, s() = drum/sample
  miniSrc: string; // raw content inside the quotes
  fastFactor: number; // from .fast(N) inside note()/s() call, default 1
  scale: string | null; // from .scale("B3:major"), null for note()/s()
}

export interface ArrangeEntry {
  cycles: number;
  patternVar: string | null; // null for silence — single var reference
  stackVars: string[]; // for stack(a, b, c) entries — multiple vars
  slowFactor: number; // from .slow(N)
}

export interface ArrangeDecl {
  varName: string;
  entries: ArrangeEntry[];
  soundName: string | null; // from .s("gm_...")
  gain: number;
  pan: number;
}

export interface StrudelDocument {
  bpm: number;
  beatsPerBar: number;
  beatType: number;
  keyName: string;
  voiceDecls: VoiceDecl[];
  arrangeDecls: ArrangeDecl[];
  stackVars: string[];
  warnings: Warning[];
}

// ── Musical intermediate representation ───────────────────────────────────

export interface NoteEvent {
  startBeat: number; // onset in beats from part start
  durationBeats: number;
  midi: number; // MIDI note number (0-127), -1 for rest
  isRest: boolean;
  isDrum: boolean;
  isChord: boolean; // true for 2nd+ simultaneous note
}

export interface MusicPart {
  id: string; // "P1", "P2", ...
  name: string;
  isDrum: boolean;
  midiProgram: number; // 0-based
  midiChannel: number; // 0-based (9 = drums)
  gain: number; // 0-1
  pan: number; // 0-1
  events: NoteEvent[];
}

// ── Conversion result ─────────────────────────────────────────────────────

export interface ConvertResult {
  blob: Blob;
  warnings: Warning[];
}
