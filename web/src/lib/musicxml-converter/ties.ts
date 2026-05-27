/**
 * Stage 4: Tie Merging — merge tied notes within and across measures,
 * grouping cross-measure ties into MeasureGroups.
 */

import type { Note, Measure, MeasureGroup } from "./types";
import { computeGroupCycles, computeGroupSlots } from "./types";

/** Merge tied notes within a single note list (in place). */
function mergeWithinMeasureTies(notes: Note[]): void {
  if (notes.length < 2) return;
  let i = 0;
  while (i < notes.length - 1) {
    const n = notes[i];
    if (n.tie_start && !n.is_rest) {
      let merged = false;
      let j = i + 1;
      while (j < notes.length) {
        const nxt = notes[j];
        if (nxt.is_chord) {
          j++;
          continue;
        }
        if (nxt.tie_stop && nxt.midi_pitch === n.midi_pitch && !nxt.is_rest) {
          n.duration += nxt.duration;
          n.tie_start = nxt.tie_start;
          notes.splice(j, 1);
          merged = true;
        }
        break; // stop after first non-chord note
      }
      if (merged) continue; // re-check same i
    }
    i++;
  }
}

/** Find the last non-rest, non-chord note in a list. */
function findLastMelodic(notes: Note[]): Note | undefined {
  for (let i = notes.length - 1; i >= 0; i--) {
    if (!notes[i].is_rest && !notes[i].is_chord) return notes[i];
  }
  return undefined;
}

/** Find the first non-rest, non-chord note in a list. */
function findFirstMelodic(notes: Note[]): Note | undefined {
  for (const n of notes) {
    if (!n.is_rest && !n.is_chord) return n;
  }
  return undefined;
}

/**
 * Merge tied notes and group measures connected by cross-measure ties.
 *
 * 1. Resolve within-measure ties for each measure
 * 2. Detect cross-measure tie boundaries
 * 3. Group consecutive tied measures
 * 4. Flatten and resolve ties within multi-measure groups
 */
export function mergeTiesAndGroup(
  voiceMeasures: Note[][],
  measures: Measure[],
): MeasureGroup[] {
  if (voiceMeasures.length === 0) return [];

  // Phase 1: within-measure tie merging
  for (const notes of voiceMeasures) {
    mergeWithinMeasureTies(notes);
  }

  // Phase 2: detect cross-measure tie boundaries
  const hasTieAtBoundary: boolean[] = [];
  for (let mi = 0; mi < voiceMeasures.length - 1; mi++) {
    const lastNote = findLastMelodic(voiceMeasures[mi]);
    const firstNote = findFirstMelodic(voiceMeasures[mi + 1]);
    hasTieAtBoundary.push(
      lastNote !== undefined &&
        firstNote !== undefined &&
        lastNote.tie_start &&
        firstNote.tie_stop &&
        lastNote.midi_pitch === firstNote.midi_pitch,
    );
  }

  // Phase 3: form groups from consecutive tied boundaries
  const groupRanges: [number, number][] = []; // [startIdx, endIdx] inclusive
  let groupStart = 0;
  for (let mi = 0; mi < voiceMeasures.length; mi++) {
    if (mi === voiceMeasures.length - 1 || !hasTieAtBoundary[mi]) {
      groupRanges.push([groupStart, mi]);
      groupStart = mi + 1;
    }
  }

  // Phase 4: build MeasureGroups
  const groups: MeasureGroup[] = [];
  for (const [start, end] of groupRanges) {
    const groupMeasures = measures.slice(start, end + 1);

    if (start === end) {
      // Singleton group — no cross-measure ties to resolve
      groups.push({
        notes: voiceMeasures[start],
        measures: groupMeasures,
        totalSlots: computeGroupSlots(groupMeasures),
        cycles: computeGroupCycles(groupMeasures),
      });
    } else {
      // Multi-measure group — normalize divisions and flatten
      let maxDiv = 0;
      for (let mi = start; mi <= end; mi++) {
        if (measures[mi].divisions > maxDiv) maxDiv = measures[mi].divisions;
      }

      const flattened: Note[] = [];
      for (let mi = start; mi <= end; mi++) {
        const mDiv = measures[mi].divisions;
        const scale = maxDiv / mDiv;
        for (const n of voiceMeasures[mi]) {
          if (scale !== 1) {
            flattened.push({ ...n, duration: Math.round(n.duration * scale) });
          } else {
            flattened.push(n);
          }
        }
      }

      // Resolve ties in the flattened list (cross-measure ties are now adjacent)
      mergeWithinMeasureTies(flattened);

      groups.push({
        notes: flattened,
        measures: groupMeasures,
        totalSlots: computeGroupSlots(groupMeasures),
        cycles: computeGroupCycles(groupMeasures),
      });
    }
  }

  return groups;
}
