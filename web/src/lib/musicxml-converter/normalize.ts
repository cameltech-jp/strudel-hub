/**
 * Stage 2: Normalize — expand repeats, voltas, D.C./D.S./Coda, split voices.
 */

import type { Measure, Note } from "./types";

/** Expand repeats, voltas, D.C., D.S., and Coda into linear measure list. */
export function unrollRepeats(measures: Measure[]): Measure[] {
  let result = expandSimpleRepeats(measures);
  result = expandNavigation(result);
  return result;
}

/** Expand |: :| repeats and volta brackets. */
function expandSimpleRepeats(measures: Measure[]): Measure[] {
  const result: Measure[] = [];
  let repeatStart = 0;
  const voltaSections = new Map<number, Measure[]>();
  let currentVolta = 0;
  let inVolta = false;
  let pendingRepeat = false;

  let i = 0;
  while (i < measures.length) {
    const m = measures[i];

    if (m.repeat_forward) {
      repeatStart = result.length;
    }

    // Track volta start
    if (m.ending_start > 0) {
      currentVolta = m.ending_start;
      inVolta = true;
      if (!voltaSections.has(currentVolta)) {
        voltaSections.set(currentVolta, []);
      }
    }

    if (inVolta && currentVolta > 0) {
      voltaSections.get(currentVolta)!.push(m);
    } else {
      result.push(m);
    }

    // Track volta end
    if (m.ending_stop) {
      inVolta = false;
    }

    if (m.repeat_backward) {
      if (inVolta) {
        pendingRepeat = true;
      } else if (voltaSections.size > 0) {
        if (i + 1 < measures.length && measures[i + 1].ending_start > 0) {
          pendingRepeat = true;
        } else {
          doVoltaExpand(result, repeatStart, voltaSections);
          voltaSections.clear();
          currentVolta = 0;
          pendingRepeat = false;
          repeatStart = result.length;
        }
      } else {
        // Simple repeat (no voltas)
        const section = result.slice(repeatStart);
        for (let r = 0; r < m.repeat_times - 1; r++) {
          result.push(...section);
        }
        repeatStart = result.length;
      }
    }

    // After exiting a volta, check if all voltas are done
    if (pendingRepeat && !inVolta && m.ending_stop) {
      if (i + 1 < measures.length && measures[i + 1].ending_start > 0) {
        // More voltas coming
      } else {
        doVoltaExpand(result, repeatStart, voltaSections);
        voltaSections.clear();
        currentVolta = 0;
        pendingRepeat = false;
        repeatStart = result.length;
      }
    }

    i++;
  }

  // Handle any remaining pending voltas
  if (voltaSections.size > 0) {
    doVoltaExpand(result, repeatStart, voltaSections);
  }

  return result;
}

/** Expand volta brackets: base + volta1, base + volta2, etc. */
function doVoltaExpand(
  result: Measure[],
  repeatStart: number,
  voltaSections: Map<number, Measure[]>,
): void {
  const base = result.slice(repeatStart);
  const sortedVoltas = Array.from(voltaSections.keys()).sort((a, b) => a - b);

  // First volta: base (already in result) + volta 1
  if (sortedVoltas.length > 0) {
    result.push(...voltaSections.get(sortedVoltas[0])!);
  }
  // Subsequent voltas: repeat base + volta N
  for (let vi = 1; vi < sortedVoltas.length; vi++) {
    result.push(...base);
    result.push(...voltaSections.get(sortedVoltas[vi])!);
  }
}

/** Expand D.C., D.S., and Coda jumps into linear form. */
function expandNavigation(measures: Measure[]): Measure[] {
  let segnoIdx: number | null = null;
  let codaIdx: number | null = null;
  let fineIdx: number | null = null;

  for (let i = 0; i < measures.length; i++) {
    if (measures[i].segno) segnoIdx = i;
    if (measures[i].coda) codaIdx = i;
    if (measures[i].fine) fineIdx = i;
  }

  const hasNav = measures.some((m) => m.da_capo || m.dal_segno || m.to_coda);
  if (!hasNav) return measures;

  const result: Measure[] = [];
  let i = 0;
  while (i < measures.length) {
    const m = measures[i];
    result.push(m);

    if (m.to_coda && codaIdx !== null) {
      result.push(...measures.slice(codaIdx));
      break;
    } else if (m.da_capo) {
      const end = fineIdx !== null ? fineIdx + 1 : measures.length;
      result.push(...measures.slice(0, end));
      break;
    } else if (m.dal_segno && segnoIdx !== null) {
      const end = fineIdx !== null ? fineIdx + 1 : measures.length;
      result.push(...measures.slice(segnoIdx, end));
      break;
    }

    i++;
  }

  return result;
}

/**
 * Split a part's measures into per-voice note lists.
 * Returns Map<voice_number, Note[][] (notes per measure)>.
 */
export function splitVoices(measures: Measure[]): Map<number, Note[][]> {
  const voiceNums = new Set<number>();
  for (const m of measures) {
    for (const n of m.notes) {
      voiceNums.add(n.voice);
    }
  }
  if (voiceNums.size === 0) voiceNums.add(1);

  const result = new Map<number, Note[][]>();
  for (const v of Array.from(voiceNums).sort((a, b) => a - b)) {
    const voiceMeasures: Note[][] = [];
    for (const m of measures) {
      const voiceNotes = m.notes.filter((n) => n.voice === v);
      voiceMeasures.push(voiceNotes);
    }
    result.set(v, voiceMeasures);
  }

  return result;
}
