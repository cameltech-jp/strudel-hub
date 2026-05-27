/**
 * Stage 2: Convert a StrudelDocument into MusicPart[] by evaluating
 * mini-notation ASTs into timed NoteEvent sequences.
 */

import type {
  MiniNode,
  StrudelDocument,
  VoiceDecl,
  NoteEvent,
  MusicPart,
  Warning,
} from "./types";
import { parseMiniNotation } from "./parse";
import {
  GM_PROGRAM_MAP,
  GM_DRUM_MAP,
} from "../musicxml-converter/constants";

// ── Reverse lookup tables (built once) ────────────────────────────────────

const SOUND_TO_PROGRAM: Record<string, number> = {};
for (const [prog, name] of Object.entries(GM_PROGRAM_MAP)) {
  if (!(name in SOUND_TO_PROGRAM)) {
    SOUND_TO_PROGRAM[name] = Number(prog);
  }
}

const DRUM_SAMPLE_TO_MIDI: Record<string, number> = {};
for (const [midi, name] of Object.entries(GM_DRUM_MAP)) {
  if (!(name in DRUM_SAMPLE_TO_MIDI)) {
    DRUM_SAMPLE_TO_MIDI[name] = Number(midi);
  }
}

// ── Note name → MIDI conversion ──────────────────────────────────────────

/** Parse a Strudel note name like "c4", "bb3", "f#5" to MIDI number. */
function strudelNoteToMidi(name: string): number | null {
  // Match: letter, optional accidental (#/b/s/f), octave digit(s)
  const m = name.match(/^([a-g])(#{1,2}|b{1,2}|s{1,2}|f{1,2})?(-?\d+)$/i);
  if (!m) return null;

  const step = m[1].toLowerCase();
  const accidental = m[2] ?? "";
  const octave = parseInt(m[3], 10);

  const baseMap: Record<string, number> = {
    c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11,
  };
  const base = baseMap[step];
  if (base === undefined) return null;

  let alter = 0;
  if (accidental === "#" || accidental === "s") alter = 1;
  else if (accidental === "##" || accidental === "ss") alter = 2;
  else if (accidental === "b" || accidental === "f") alter = -1;
  else if (accidental === "bb" || accidental === "ff") alter = -2;

  return (octave + 1) * 12 + base + alter;
}

/** Get MIDI drum note from sample name. Strips :N sample variant suffix. */
function drumSampleToMidi(name: string): number | null {
  // Strip :N variant suffix (e.g. "bd:2" → "bd", "sd:3" → "sd")
  const baseName = name.includes(":") ? name.split(":")[0] : name;
  return DRUM_SAMPLE_TO_MIDI[baseName] ?? DRUM_SAMPLE_TO_MIDI[name] ?? null;
}

// ── Scale degree → MIDI mapping ──────────────────────────────────────────

/** Scale intervals in semitones from root. */
const SCALE_INTERVALS: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  "harmonic minor": [0, 2, 3, 5, 7, 8, 11],
  "melodic minor": [0, 2, 3, 5, 7, 9, 11],
  pentatonic: [0, 2, 4, 7, 9],
  "minor pentatonic": [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  "whole tone": [0, 2, 4, 6, 8, 10],
};

/** Parse scale string like "B3:major" → { rootMidi, intervals }. */
function parseScale(scaleStr: string): { rootMidi: number; intervals: number[] } | null {
  const parts = scaleStr.split(":");
  if (parts.length < 2) return null;

  const rootName = parts[0];
  const modeName = parts.slice(1).join(":").toLowerCase().trim();

  const rootMidi = strudelNoteToMidi(rootName);
  if (rootMidi === null) return null;

  const intervals = SCALE_INTERVALS[modeName] ?? SCALE_INTERVALS["major"];
  return { rootMidi, intervals };
}

/** Convert a scale degree number to MIDI note. Handles negative degrees and octave wrapping. */
function scaleDegreeToMidi(degree: number, rootMidi: number, intervals: number[]): number {
  const scaleLen = intervals.length;
  // Handle negative degrees and octave wrapping
  const octaveOffset = Math.floor(degree / scaleLen);
  const degreeInScale = ((degree % scaleLen) + scaleLen) % scaleLen;
  return rootMidi + octaveOffset * 12 + intervals[degreeInScale];
}

// ── Mini-notation AST → NoteEvent[] evaluation ──────────────────────────────────

interface EvalContext {
  startBeat: number;
  totalBeats: number;
  isDrum: boolean;
  cycleBeats: number; // beats per cycle (for <alternate>)
  cycleIndex: number; // which cycle repetition we're in (for <alternate>)
  scaleInfo: { rootMidi: number; intervals: number[] } | null; // for n() patterns
  warnings: Warning[];
}

/** Evaluate a mini-notation AST node into NoteEvent[]. */
function evalNode(node: MiniNode, ctx: EvalContext): NoteEvent[] {
  // Handle *N speed on leaf notes: repeat N times within the slot
  if ("speed" in node && node.speed > 1 && Number.isInteger(node.speed) && (node.kind === "note" || node.kind === "chord")) {
    const repeatCount = node.speed;
    const subDuration = ctx.totalBeats / repeatCount;
    const events: NoteEvent[] = [];
    for (let i = 0; i < repeatCount; i++) {
      const subCtx: EvalContext = { ...ctx, startBeat: ctx.startBeat + i * subDuration, totalBeats: subDuration };
      if (node.kind === "note") {
        events.push(...evalNote(node.value, subCtx));
      } else {
        events.push(...evalChord(node.members, subCtx));
      }
    }
    return events;
  }

  switch (node.kind) {
    case "note":
      return evalNote(node.value, ctx);
    case "rest":
      return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: 0, isRest: true, isDrum: false, isChord: false }];
    case "chord":
      return evalChord(node.members, ctx);
    case "sequence":
      return evalSequence(node, ctx);
    case "alternate":
      return evalAlternate(node, ctx);
  }
}

function evalNote(value: string, ctx: EvalContext): NoteEvent[] {
  if (ctx.isDrum) {
    const midi = drumSampleToMidi(value);
    if (midi !== null) {
      return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi, isRest: false, isDrum: true, isChord: false }];
    }
    // Try as a pitched note (midi:N pattern from converter)
    const midiMatch = value.match(/^midi:(\d+)$/);
    if (midiMatch) {
      return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: parseInt(midiMatch[1], 10), isRest: false, isDrum: true, isChord: false }];
    }
    if (!ctx.warnings.some((w) => w.message.includes(`'${value}'`))) {
      ctx.warnings.push({ message: `Unknown drum sample '${value}' — treated as rest` });
    }
    return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: 0, isRest: true, isDrum: false, isChord: false }];
  }

  // Try as note name first (c3, eb4, f#5, etc.) — works for both note() and n()
  const midi = strudelNoteToMidi(value);
  if (midi !== null) {
    return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi, isRest: false, isDrum: false, isChord: false }];
  }

  // Try as number — either scale degree (with .scale()) or raw MIDI note
  const numVal = parseFloat(value);
  if (!isNaN(numVal)) {
    if (ctx.scaleInfo) {
      const scaleMidi = scaleDegreeToMidi(Math.round(numVal), ctx.scaleInfo.rootMidi, ctx.scaleInfo.intervals);
      return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: scaleMidi, isRest: false, isDrum: false, isChord: false }];
    }
    // Raw MIDI note number (e.g. note("48 52 55"))
    const midiNote = Math.round(numVal);
    if (midiNote >= 0 && midiNote <= 127) {
      return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: midiNote, isRest: false, isDrum: false, isChord: false }];
    }
  }

  // Try as drum sample in a note() context
  const drumMidi = drumSampleToMidi(value);
  if (drumMidi !== null) {
    return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: drumMidi, isRest: false, isDrum: true, isChord: false }];
  }

  ctx.warnings.push({ message: `Unrecognized note '${value}' — treated as rest` });
  return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: 0, isRest: true, isDrum: false, isChord: false }];
}

function evalChord(members: string[], ctx: EvalContext): NoteEvent[] {
  const events: NoteEvent[] = [];
  for (let i = 0; i < members.length; i++) {
    const value = members[i].trim();
    if (!value) continue;

    if (ctx.isDrum) {
      const midi = drumSampleToMidi(value);
      if (midi !== null) {
        events.push({ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi, isRest: false, isDrum: true, isChord: i > 0 });
      }
    } else {
      const midi = strudelNoteToMidi(value);
      if (midi !== null) {
        events.push({ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi, isRest: false, isDrum: false, isChord: i > 0 });
      }
    }
  }
  if (events.length === 0) {
    return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: 0, isRest: true, isDrum: false, isChord: false }];
  }
  return events;
}

function evalSequence(node: { children: MiniNode[]; speed: number }, ctx: EvalContext): NoteEvent[] {
  const children = node.children;
  if (children.length === 0) {
    return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: 0, isRest: true, isDrum: false, isChord: false }];
  }

  // Apply speed modifier: *N repeats the pattern N times
  const speed = node.speed;
  let effectiveChildren = children;
  if (speed > 1 && Number.isInteger(speed)) {
    effectiveChildren = [];
    for (let i = 0; i < speed; i++) {
      effectiveChildren.push(...children);
    }
  }

  // Calculate total weight
  const totalWeight = effectiveChildren.reduce((sum, c) => sum + c.weight, 0);
  if (totalWeight <= 0) return [];

  // Allocate beats proportionally
  const events: NoteEvent[] = [];
  let currentBeat = ctx.startBeat;

  for (let i = 0; i < effectiveChildren.length; i++) {
    const child = effectiveChildren[i];
    const childBeats = (child.weight / totalWeight) * ctx.totalBeats;
    if (childBeats <= 0) continue;

    const childCtx: EvalContext = {
      ...ctx,
      startBeat: currentBeat,
      totalBeats: childBeats,
    };
    events.push(...evalNode(child, childCtx));
    currentBeat += childBeats;
  }

  return events;
}

function evalAlternate(node: { choices: MiniNode[]; weight: number }, ctx: EvalContext): NoteEvent[] {
  if (node.choices.length === 0) {
    return [{ startBeat: ctx.startBeat, durationBeats: ctx.totalBeats, midi: 0, isRest: true, isDrum: false, isChord: false }];
  }

  if (node.choices.length > 1 && !ctx.warnings.some((w) => w.message.includes("Alternate pattern"))) {
    ctx.warnings.push({ message: `Alternate pattern '<...>' expanded across cycles — each cycle uses next choice` });
  }

  // Expand across cycles: divide totalBeats into cycle-sized chunks
  const events: NoteEvent[] = [];
  const cycleBeats = ctx.cycleBeats;

  if (cycleBeats <= 0 || ctx.totalBeats <= cycleBeats) {
    // Single cycle: use the choice based on cycle index
    const choice = node.choices[ctx.cycleIndex % node.choices.length];
    return evalNode(choice, ctx);
  }

  let currentBeat = ctx.startBeat;
  let cycleIndex = 0;
  let remaining = ctx.totalBeats;

  while (remaining > 1e-9) {
    const chunkBeats = Math.min(cycleBeats, remaining);
    const choice = node.choices[cycleIndex % node.choices.length];
    const childCtx: EvalContext = {
      ...ctx,
      startBeat: currentBeat,
      totalBeats: chunkBeats,
    };
    events.push(...evalNode(choice, childCtx));
    currentBeat += chunkBeats;
    remaining -= chunkBeats;
    cycleIndex++;
  }

  return events;
}

// ── Top-level conversion ─────────────────────────────────────────────────

/** Determine if a part is a drum part from its sound name and voice decls. */
function isDrumPart(soundName: string | null, voiceDecls: VoiceDecl[]): boolean {
  // If any voice decl uses s() (sample-based), it's a drum part
  if (voiceDecls.some((v) => v.type === "s")) return true;
  if (soundName?.includes("drum")) return true;
  return false;
}

/** Derive a clean part name from variable name or sound name. */
function derivePartName(varName: string, soundName: string | null, isDrum: boolean, partIndex: number): string {
  // Clean up internal _inline_ names
  if (!varName.startsWith("_inline_")) return varName;
  if (soundName) {
    // Use the sound name, cleaned up: "gm_piano" → "Piano", "sawtooth" → "Sawtooth"
    const clean = soundName.replace(/^gm_/, "").replace(/_/g, " ");
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  }
  if (isDrum) return `Drums ${partIndex}`;
  return `Part ${partIndex}`;
}

/** Count max alternation depth to determine minimum cycles needed. */
function countAlternates(node: MiniNode): number {
  switch (node.kind) {
    case "alternate":
      return node.choices.length;
    case "sequence":
      return Math.max(1, ...node.children.map(countAlternates));
    case "note":
    case "rest":
    case "chord":
      return 1;
  }
}

/**
 * Split a mini-notation string on top-level commas into parallel layers.
 * In Strudel, commas mean "play simultaneously" (stack).
 */
function splitCommaLayers(src: string): string[] {
  const layers: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of src) {
    if (ch === "[" || ch === "<" || ch === "(") depth++;
    else if (ch === "]" || ch === ">" || ch === ")") depth--;
    if (ch === "," && depth === 0) {
      layers.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) layers.push(current.trim());
  return layers;
}

/** Resolve sound name to GM program number. */
function soundToProgram(soundName: string | null): number {
  if (!soundName) return 0;
  return SOUND_TO_PROGRAM[soundName] ?? 0;
}

/** Convert a StrudelDocument into MusicPart[]. */
export function convertToParts(doc: StrudelDocument, warnings: Warning[]): MusicPart[] {
  const voiceDeclMap = new Map<string, VoiceDecl>();
  for (const v of doc.voiceDecls) {
    voiceDeclMap.set(v.varName, v);
  }

  const beatsPerCycle = doc.beatsPerBar;
  const parts: MusicPart[] = [];
  let partIndex = 0;

  // If we have arrange declarations, use them as the primary structure
  if (doc.arrangeDecls.length > 0) {
    // First pass: find the effective total cycles of the longest arrange,
    // accounting for alternates (a pattern with <a b c d> needs 4 cycles).
    let globalMaxTotalCycles = 0;
    for (const arrange of doc.arrangeDecls) {
      let arrangeTotalCycles = 0;
      let arrangeMaxAlt = 1;
      for (const entry of arrange.entries) {
        arrangeTotalCycles += entry.cycles;
        const varNames = entry.patternVar ? [entry.patternVar] : entry.stackVars;
        for (const vn of varNames) {
          const vd = voiceDeclMap.get(vn);
          if (!vd) continue;
          for (const layerSrc of splitCommaLayers(vd.miniSrc)) {
            const ast = parseMiniNotation(layerSrc);
            arrangeMaxAlt = Math.max(arrangeMaxAlt, countAlternates(ast));
          }
        }
      }
      // Effective cycles: the arrange's own length × alternates it needs to cover
      const effectiveCycles = arrangeTotalCycles * arrangeMaxAlt;
      globalMaxTotalCycles = Math.max(globalMaxTotalCycles, effectiveCycles);
    }

    for (const arrange of doc.arrangeDecls) {
      // Determine if this arrange has stack() entries — if so, we need per-voice parts
      const hasStackEntries = arrange.entries.some((e) => e.stackVars.length > 0);

      if (hasStackEntries) {
        // Stack-based arrange: collect all unique voice vars, build one part per voice
        const allVarNames = new Set<string>();
        for (const entry of arrange.entries) {
          if (entry.patternVar) allVarNames.add(entry.patternVar);
          for (const v of entry.stackVars) allVarNames.add(v);
        }

        for (const voiceVar of allVarNames) {
          const voiceDecl = voiceDeclMap.get(voiceVar);
          if (!voiceDecl) {
            warnings.push({ message: `Variable '${voiceVar}' in stack() not found — skipped` });
            continue;
          }
          const partIsDrum = voiceDecl.type === "s";
          const layers = splitCommaLayers(voiceDecl.miniSrc);
          const maxLayers = layers.length;

          for (let layerIdx = 0; layerIdx < maxLayers; layerIdx++) {
            const events: NoteEvent[] = [];
            let currentBeat = 0;

            for (const entry of arrange.entries) {
              const totalCycleBeats = entry.cycles * beatsPerCycle;
              // Does this voice play in this entry?
              const plays = entry.patternVar === voiceVar || entry.stackVars.includes(voiceVar);

              if (!plays) {
                events.push({ startBeat: currentBeat, durationBeats: totalCycleBeats, midi: 0, isRest: true, isDrum: false, isChord: false });
                currentBeat += totalCycleBeats;
                continue;
              }

              const layerSrc = layers[Math.min(layerIdx, layers.length - 1)];
              const fast = voiceDecl.fastFactor;
              const ast = parseMiniNotation(layerSrc);
              const patternBeats = beatsPerCycle * entry.slowFactor / fast;
              const repeatCount = Math.max(1, Math.round(totalCycleBeats / patternBeats));

              const voiceScale = voiceDecl.scale ? parseScale(voiceDecl.scale) : null;
              for (let r = 0; r < repeatCount; r++) {
                const ctx: EvalContext = {
                  startBeat: currentBeat,
                  totalBeats: patternBeats,
                  isDrum: partIsDrum,
                  cycleBeats: patternBeats,
                  cycleIndex: r,
                  scaleInfo: voiceScale,
                  warnings,
                };
                events.push(...evalNode(ast, ctx));
                currentBeat += patternBeats;
              }
            }

            partIndex++;
            parts.push({
              id: `P${partIndex}`,
              name: maxLayers > 1 ? `${voiceVar} ${layerIdx + 1}` : voiceVar,
              isDrum: partIsDrum,
              midiProgram: soundToProgram(arrange.soundName),
              midiChannel: partIsDrum ? 9 : partIndex - 1 < 9 ? partIndex - 1 : partIndex,
              gain: arrange.gain,
              pan: arrange.pan,
              events,
            });
          }
        }
      } else {
        // Simple arrange: single patternVar per entry (existing logic)
        const referencedDecls: VoiceDecl[] = [];
        for (const entry of arrange.entries) {
          if (entry.patternVar) {
            const v = voiceDeclMap.get(entry.patternVar);
            if (v) referencedDecls.push(v);
          }
        }
        const isDrum = isDrumPart(arrange.soundName, referencedDecls);

        const layerSources: { miniSrc: string; voiceDecl: VoiceDecl | null }[][] = [];
        for (const entry of arrange.entries) {
          if (entry.patternVar === null && entry.stackVars.length === 0) {
            layerSources.push([{ miniSrc: "~", voiceDecl: null }]);
            continue;
          }
          const voiceDecl = entry.patternVar ? voiceDeclMap.get(entry.patternVar) : null;
          if (entry.patternVar && !voiceDecl) {
            warnings.push({ message: `Variable '${entry.patternVar}' referenced in arrange() not found — section treated as rest` });
            layerSources.push([{ miniSrc: "~", voiceDecl: null }]);
            continue;
          }
          if (voiceDecl) {
            const layers = splitCommaLayers(voiceDecl.miniSrc);
            layerSources.push(layers.map((l) => ({ miniSrc: l, voiceDecl })));
          } else {
            layerSources.push([{ miniSrc: "~", voiceDecl: null }]);
          }
        }

        const maxLayers = Math.max(1, ...layerSources.map((ls) => ls.length));

        // Compute this arrange's total cycles
        const arrangeTotalCycles = arrange.entries.reduce((sum, e) => sum + e.cycles, 0);
        // For short arranges (e.g. inline 1-cycle patterns), repeat to fill the global max
        const cycleMultiplier = arrangeTotalCycles < globalMaxTotalCycles && arrangeTotalCycles > 0
          ? Math.round(globalMaxTotalCycles / arrangeTotalCycles)
          : 1;

        for (let layerIdx = 0; layerIdx < maxLayers; layerIdx++) {
          const events: NoteEvent[] = [];
          let currentBeat = 0;

          for (let rep = 0; rep < cycleMultiplier; rep++) {
            for (let entryIdx = 0; entryIdx < arrange.entries.length; entryIdx++) {
              const entry = arrange.entries[entryIdx];
              const layers = layerSources[entryIdx];
              const layer = layers[Math.min(layerIdx, layers.length - 1)];

              if (entry.patternVar === null || layer.miniSrc === "~") {
                const totalCycleBeats = entry.cycles * beatsPerCycle;
                events.push({ startBeat: currentBeat, durationBeats: totalCycleBeats, midi: 0, isRest: true, isDrum: false, isChord: false });
                currentBeat += totalCycleBeats;
                continue;
              }

              const partIsDrum = isDrum || (layer.voiceDecl?.type === "s");
              const voiceDecl = layer.voiceDecl;
              const resolvedDecl = voiceDecl ? voiceDeclMap.get(voiceDecl.varName) : null;
              const fast = resolvedDecl?.fastFactor ?? 1;
              const ast = parseMiniNotation(layer.miniSrc);
              const totalCycleBeats = entry.cycles * beatsPerCycle;
              const patternBeats = beatsPerCycle * entry.slowFactor / fast;
              const repeatCount = Math.max(1, Math.round(totalCycleBeats / patternBeats));
              const voiceScale = resolvedDecl?.scale ? parseScale(resolvedDecl.scale) : null;

              for (let r = 0; r < repeatCount; r++) {
                const ctx: EvalContext = {
                  startBeat: currentBeat,
                  totalBeats: patternBeats,
                  isDrum: partIsDrum ?? false,
                  cycleBeats: patternBeats,
                  cycleIndex: rep * repeatCount + r,
                  scaleInfo: voiceScale,
                  warnings,
                };
                events.push(...evalNode(ast, ctx));
                currentBeat += patternBeats;
              }
            }
          }

          partIndex++;
          const partName = derivePartName(arrange.varName, arrange.soundName, isDrum, partIndex);
          parts.push({
            id: `P${partIndex}`,
            name: maxLayers > 1 ? `${partName} ${layerIdx + 1}` : partName,
            isDrum,
            midiProgram: soundToProgram(arrange.soundName),
            midiChannel: isDrum ? 9 : partIndex - 1 < 9 ? partIndex - 1 : partIndex,
            gain: arrange.gain,
            pan: arrange.pan,
            events,
          });
        }
      }
    }
  } else {
    // No arrange — treat each voice decl as a standalone single-cycle part
    for (const voiceDecl of doc.voiceDecls) {
      const isDrum = voiceDecl.type === "s";
      const ast = parseMiniNotation(voiceDecl.miniSrc);
      const voiceScale = voiceDecl.scale ? parseScale(voiceDecl.scale) : null;

      const ctx: EvalContext = {
        startBeat: 0,
        totalBeats: beatsPerCycle,
        isDrum,
        cycleBeats: beatsPerCycle,
        cycleIndex: 0,
        scaleInfo: voiceScale,
        warnings,
      };
      const events = evalNode(ast, ctx);

      partIndex++;
      parts.push({
        id: `P${partIndex}`,
        name: voiceDecl.varName,
        isDrum,
        midiProgram: 0,
        midiChannel: isDrum ? 9 : partIndex - 1 < 9 ? partIndex - 1 : partIndex,
        gain: 1.0,
        pan: 0.5,
        events,
      });
    }
  }

  // Handle standalone voice declarations not referenced in any arrange
  if (doc.arrangeDecls.length > 0) {
    const referencedVars = new Set<string>();
    for (const a of doc.arrangeDecls) {
      for (const e of a.entries) {
        if (e.patternVar) referencedVars.add(e.patternVar);
      }
    }

    for (const voiceDecl of doc.voiceDecls) {
      if (referencedVars.has(voiceDecl.varName)) continue;

      // Check if this var is in the stack
      if (!doc.stackVars.includes(voiceDecl.varName)) continue;

      const isDrum = voiceDecl.type === "s";
      const ast = parseMiniNotation(voiceDecl.miniSrc);
      const voiceScale = voiceDecl.scale ? parseScale(voiceDecl.scale) : null;

      const ctx: EvalContext = {
        startBeat: 0,
        totalBeats: beatsPerCycle,
        isDrum,
        cycleBeats: beatsPerCycle,
        cycleIndex: 0,
        scaleInfo: voiceScale,
        warnings,
      };
      const events = evalNode(ast, ctx);

      partIndex++;
      parts.push({
        id: `P${partIndex}`,
        name: voiceDecl.varName,
        isDrum,
        midiProgram: 0,
        midiChannel: isDrum ? 9 : partIndex - 1 < 9 ? partIndex - 1 : partIndex,
        gain: 1.0,
        pan: 0.5,
        events,
      });
    }
  }

  return parts;
}
