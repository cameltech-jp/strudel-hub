/**
 * Stage 5: Strudel Code Generation — produce Strudel JS code from processed data.
 */

import type { PartInfo, Measure, StrudelBar } from "./types";
import { makeStrudelNote, computeGroupCycles } from "./types";
import { GM_PROGRAM_MAP, FIFTHS_TO_KEY } from "./constants";
import { find, findAll, text, intVal } from "./xml-helpers";
import { unrollRepeats, splitVoices } from "./normalize";
import { notesToStrudelBar } from "./quantize";
import { mergeTiesAndGroup } from "./ties";

/** Convert one StrudelBar to mini-notation string. */
function barToMiniNotation(bar: StrudelBar): string {
  const tokens: string[] = [];
  for (const n of bar.notes) {
    if (n.is_rest) {
      tokens.push(n.slots > 1 ? `~@${n.slots}` : "~");
    } else if (n.is_chord) {
      const chordStr = `[${n.chord_names.join(",")}]`;
      tokens.push(n.slots > 1 ? `${chordStr}@${n.slots}` : chordStr);
    } else {
      tokens.push(n.slots > 1 ? `${n.name}@${n.slots}` : n.name);
    }
  }
  return tokens.join(" ");
}

/** Check if a pattern is all rests. */
function isRestPattern(pat: string): boolean {
  const tokens = pat.replace(/@/g, " ").split(/\s+/);
  return tokens.every(
    (t) => t === "~" || t.replace(/\./g, "").match(/^\d+$/) !== null,
  );
}

/** Format a cycle count as a clean number string. */
function formatCycles(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 10000) / 10000);
}

/** Sanitize a string for use as a JS variable name. */
function sanitizeVar(name: string): string {
  let v = name.replace(/ /g, "_").replace(/-/g, "_").replace(/[^a-zA-Z0-9_]/g, "");
  if (!v || /^\d/.test(v)) v = `part_${v}`;
  return v.slice(0, 24);
}

/** Detect key signature from the first part's first measure attributes. */
export function detectKeyAndFlats(root: Element): [string, boolean] {
  const MINOR_MAP: Record<string, string> = {
    C: "Am", G: "Em", D: "Bm", A: "F#m",
    E: "C#m", B: "G#m", "F#": "D#m", "C#": "A#m",
    F: "Dm", Bb: "Gm", Eb: "Cm", Ab: "Fm",
    Db: "Bbm", Gb: "Ebm", Cb: "Abm",
  };

  for (const partEl of findAll(root, "part")) {
    for (const measureEl of findAll(partEl, "measure")) {
      for (let ci = 0; ci < measureEl.children.length; ci++) {
        const child = measureEl.children[ci];
        if (child.localName === "attributes") {
          const keyEl = find(child, "key");
          if (keyEl) {
            const fifths = intVal(find(keyEl, "fifths"), 0);
            const mode = text(find(keyEl, "mode"));
            const entry = FIFTHS_TO_KEY[fifths];
            let [keyName, useFlats] = entry ?? ["C", false];
            if (mode === "minor") {
              keyName = MINOR_MAP[keyName] ?? keyName + "m";
            }
            return [keyName, useFlats];
          }
        }
      }
      break; // Only check first measure of first part
    }
  }
  return ["C", false];
}

/** Extract title from MusicXML. */
export function detectTitle(root: Element): string {
  const mt = find(root, "movement-title");
  if (mt && text(mt)) return text(mt);

  const work = find(root, "work");
  if (work) {
    const wt = find(work, "work-title");
    if (wt && text(wt)) return text(wt);
  }

  for (const credit of findAll(root, "credit")) {
    const cw = find(credit, "credit-words");
    if (cw && text(cw)) return text(cw);
  }

  return "Untitled";
}

/** Generate Strudel code from parsed parts and measures. */
export function generateStrudel(
  partInfos: PartInfo[],
  allMeasures: Map<string, Measure[]>,
  title: string,
  keyName: string,
  useFlats: boolean,
): string {
  // Determine initial tempo/time from first part
  let initialTempo = 120.0;
  let initialBeats = 4;
  let initialBeatType = 4;

  for (const [, measures] of allMeasures) {
    if (measures.length > 0) {
      const m0 = measures[0];
      initialBeats = m0.beats;
      initialBeatType = m0.beat_type;
      for (const m of measures.slice(0, 8)) {
        if (m.tempo > 0) {
          initialTempo = m.tempo;
          break;
        }
      }
      break;
    }
  }

  const beatsPerBar = initialBeats * (4 / initialBeatType);

  // Pre-unroll all parts so we know total cycles after expansion
  const unrolled = new Map<string, Measure[]>();
  for (const partInfo of partInfos) {
    const pid = partInfo.part_id;
    const measures = allMeasures.get(pid) ?? [];
    unrolled.set(pid, measures.length > 0 ? unrollRepeats(measures) : []);
  }

  let maxTotalCycles = 0;
  for (const [, m] of unrolled) {
    const partCycles = computeGroupCycles(m);
    if (partCycles > maxTotalCycles) maxTotalCycles = partCycles;
  }

  const lines: string[] = [];
  lines.push(`// ${title}`);
  lines.push(
    `// Converted from MusicXML — ${formatCycles(maxTotalCycles)} cycles, ${initialTempo.toFixed(0)} BPM, ${initialBeats}/${initialBeatType}`,
  );
  lines.push(`// Key: ${keyName}`);
  lines.push("");

  if (beatsPerBar === Math.floor(beatsPerBar)) {
    lines.push(`setcpm(${initialTempo.toFixed(0)}/${Math.floor(beatsPerBar)})`);
  } else {
    const cpm = initialTempo / beatsPerBar;
    lines.push(`setcps(${(cpm / 60).toFixed(4)})`);
  }
  lines.push("");
  lines.push('let silence = s("~")');
  lines.push("");

  const voiceVars: string[] = [];
  const usedVarNames = new Set<string>();

  for (const partInfo of partInfos) {
    const pid = partInfo.part_id;
    const measures = unrolled.get(pid) ?? [];
    if (measures.length === 0) continue;

    const voices = splitVoices(measures);

    for (const [voiceNum, voiceNotesByMeasure] of voices) {
      const measureGroups = mergeTiesAndGroup(voiceNotesByMeasure, measures);

      const hasNotes = measureGroups.some((g) =>
        g.notes.some((n) => !n.is_rest),
      );
      if (!hasNotes) continue;

      const baseName = sanitizeVar(partInfo.name || pid);
      let varName = voices.size > 1 ? `${baseName}_v${voiceNum}` : baseName;
      const orig = varName;
      let counter = 2;
      while (usedVarNames.has(varName)) {
        varName = `${orig}_${counter}`;
        counter++;
      }
      usedVarNames.add(varName);
      voiceVars.push(varName);

      const soundName = GM_PROGRAM_MAP[partInfo.midi_program] ?? "gm_piano";
      let voiceLabel = partInfo.name || pid;
      if (voices.size > 1) voiceLabel = `${voiceLabel} (voice ${voiceNum})`;
      lines.push(`// ── ${voiceLabel}: ${soundName} ──`);

      // Convert groups to StrudelBars with per-group padding
      const strudelBars: StrudelBar[] = [];
      const groupCyclesList: number[] = [];

      for (let gi = 0; gi < measureGroups.length; gi++) {
        const group = measureGroups[gi];
        const bar = notesToStrudelBar(
          group.notes,
          group.totalSlots,
          useFlats,
          partInfo.transpose_chromatic,
          partInfo.is_drum,
        );

        // Per-group partial bar padding
        const actualSlots = bar.notes.reduce((sum, n) => sum + n.slots, 0);
        if (actualSlots > 0 && actualSlots < group.totalSlots) {
          const diff = group.totalSlots - actualSlots;
          if (gi === 0) {
            bar.notes.unshift(makeStrudelNote({ name: "~", slots: diff, is_rest: true }));
          } else {
            bar.notes.push(makeStrudelNote({ name: "~", slots: diff, is_rest: true }));
          }
        } else if (actualSlots <= 0) {
          bar.notes = [makeStrudelNote({ name: "~", slots: group.totalSlots, is_rest: true })];
        }

        strudelBars.push(bar);
        groupCyclesList.push(group.cycles);
      }

      // Convert bars to mini-notation
      const barPatterns: string[] = [];
      for (const bar of strudelBars) {
        barPatterns.push(barToMiniNotation(bar));
      }

      // Group consecutive entries by pattern AND cyclesPerUnit
      const runs: { pattern: string; cyclesPerUnit: number; count: number }[] = [];
      for (let gi = 0; gi < barPatterns.length; gi++) {
        const pat = barPatterns[gi];
        const cyc = groupCyclesList[gi];
        const last = runs.length > 0 ? runs[runs.length - 1] : undefined;
        if (last && last.pattern === pat && last.cyclesPerUnit === cyc) {
          last.count++;
        } else {
          runs.push({ pattern: pat, cyclesPerUnit: cyc, count: 1 });
        }
      }

      // Create variables for unique patterns
      const uniquePats = new Map<string, string>();
      let patIdx = 0;
      for (const run of runs) {
        if (!uniquePats.has(run.pattern) && !isRestPattern(run.pattern)) {
          patIdx++;
          uniquePats.set(run.pattern, `${varName}_p${patIdx}`);
        }
      }

      if (partInfo.is_drum) {
        for (const [pat, pvar] of uniquePats) {
          lines.push(`let ${pvar} = s("${pat}")`);
        }
      } else {
        for (const [pat, pvar] of uniquePats) {
          lines.push(`let ${pvar} = note("${pat}")`);
        }
      }

      if (uniquePats.size > 0) lines.push("");

      // arrange() timeline with cycle-aware entries
      const arrangeEntries: string[] = [];
      for (const run of runs) {
        const totalCyc = run.count * run.cyclesPerUnit;
        if (isRestPattern(run.pattern)) {
          arrangeEntries.push(`  [${formatCycles(totalCyc)}, silence]`);
        } else {
          const pvar = uniquePats.get(run.pattern) ?? `note("${run.pattern}")`;
          if (run.cyclesPerUnit === 1) {
            arrangeEntries.push(`  [${formatCycles(totalCyc)}, ${pvar}]`);
          } else {
            arrangeEntries.push(`  [${formatCycles(totalCyc)}, ${pvar}.slow(${formatCycles(run.cyclesPerUnit)})]`);
          }
        }
      }

      // Cycle-based padding for part alignment
      const voiceTotalCycles = groupCyclesList.reduce((sum, c) => sum + c, 0);
      if (voiceTotalCycles < maxTotalCycles) {
        const remaining = maxTotalCycles - voiceTotalCycles;
        arrangeEntries.push(`  [${formatCycles(remaining)}, silence]`);
      }

      lines.push(`let ${varName} = arrange(`);
      for (const entry of arrangeEntries) {
        lines.push(`${entry},`);
      }
      lines.push(")");

      // Effects
      let effects: string;
      if (partInfo.is_drum) {
        effects = `  .gain(${partInfo.volume})`;
      } else {
        effects = `  .s("${soundName}").gain(${partInfo.volume})`;
      }
      if (Math.abs(partInfo.pan - 0.5) > 0.05) {
        effects += `.pan(${partInfo.pan})`;
      }
      lines.push(effects);
      lines.push("");
    }
  }

  // Play all voices
  lines.push("// ══ Play all voices ══");
  if (voiceVars.length === 0) {
    lines.push('$: s("~")  // no voices found');
  } else if (voiceVars.length === 1) {
    lines.push(`$: ${voiceVars[0]}`);
  } else {
    const stackArgs = voiceVars.join(",\n  ");
    lines.push(
      `$: stack(\n  ${stackArgs}\n)._pianoroll({ labels: 1, cycles: 8 })`,
    );
  }

  return lines.join("\n");
}
