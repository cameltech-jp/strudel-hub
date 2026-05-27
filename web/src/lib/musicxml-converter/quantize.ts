/**
 * Stage 3: Quantize & Slot — convert Notes to StrudelBars with slot-based durations.
 */

import type { Note, StrudelNote, StrudelBar } from "./types";
import { makeStrudelNote } from "./types";
import { GM_DRUM_MAP, SEMITONE_SHARP, SEMITONE_FLAT } from "./constants";

/** Compute total slots in one bar. */
export function computeSlotsPerBar(
  beats: number,
  beatType: number,
  divisions: number,
): number {
  return Math.floor((beats * 4 * divisions) / beatType);
}

/** Convert MIDI note number to Strudel note name like 'c4', 'bb3'. */
export function midiToStrudelName(midiNote: number, useFlats: boolean): string {
  const octave = Math.floor(midiNote / 12) - 1;
  const semitone = midiNote % 12;
  const name = useFlats ? SEMITONE_FLAT[semitone] : SEMITONE_SHARP[semitone];
  return `${name.toLowerCase()}${octave}`;
}

/** Convert a list of Notes (one measure, one voice) to a StrudelBar. */
export function notesToStrudelBar(
  notes: Note[],
  slotsPerBar: number,
  useFlats: boolean,
  transpose: number,
  isDrum: boolean,
): StrudelBar {
  if (notes.length === 0) {
    return {
      notes: [makeStrudelNote({ name: "~", slots: slotsPerBar, is_rest: true })],
    };
  }

  const bar: StrudelBar = { notes: [] };
  let i = 0;

  while (i < notes.length) {
    const n = notes[i];

    // Grace notes: skip
    if (n.is_grace) {
      i++;
      continue;
    }

    // Check for chord
    if (
      !n.is_rest &&
      !n.is_chord &&
      i + 1 < notes.length &&
      notes[i + 1].is_chord
    ) {
      const chordMembers = [n];
      let j = i + 1;
      while (j < notes.length && notes[j].is_chord) {
        chordMembers.push(notes[j]);
        j++;
      }

      const duration = n.duration;
      let slots = Math.max(1, duration);

      let namesRaw: string[];
      if (isDrum) {
        namesRaw = chordMembers.map(
          (cm) => GM_DRUM_MAP[cm.drum_note] ?? `midi:${cm.drum_note}`,
        );
      } else {
        namesRaw = chordMembers.map((cm) =>
          midiToStrudelName(cm.midi_pitch + transpose, useFlats),
        );
      }

      // Deduplicate while preserving order
      const seen = new Set<string>();
      const names: string[] = [];
      for (const nm of namesRaw) {
        if (!seen.has(nm)) {
          seen.add(nm);
          names.push(nm);
        }
      }

      // Staccato: halve duration
      let restSlots = 0;
      if (chordMembers.some((cm) => cm.staccato)) {
        restSlots = Math.max(1, Math.floor(slots / 2));
        slots = Math.max(1, slots - restSlots);
      }

      bar.notes.push(
        makeStrudelNote({
          name: "chord",
          slots,
          is_chord: true,
          chord_names: names,
        }),
      );

      if (restSlots > 0) {
        bar.notes.push(
          makeStrudelNote({ name: "~", slots: restSlots, is_rest: true }),
        );
      }

      i = j;
      continue;
    }

    // Skip chord members already handled
    if (n.is_chord) {
      i++;
      continue;
    }

    // Rest
    if (n.is_rest) {
      const slots = Math.max(1, n.duration);
      bar.notes.push(makeStrudelNote({ name: "~", slots, is_rest: true }));
      i++;
      continue;
    }

    // Single note
    const duration = n.duration;
    let slots = Math.max(1, duration);

    let name: string;
    if (isDrum) {
      name = GM_DRUM_MAP[n.drum_note] ?? `midi:${n.midi_pitch}`;
    } else {
      const pitch = n.midi_pitch + transpose;
      name = midiToStrudelName(pitch, useFlats);
    }

    // Staccato
    let restSlots = 0;
    if (n.staccato) {
      restSlots = Math.max(1, Math.floor(slots / 2));
      slots = Math.max(1, slots - restSlots);
    }

    bar.notes.push(makeStrudelNote({ name, slots }));

    if (restSlots > 0) {
      bar.notes.push(
        makeStrudelNote({ name: "~", slots: restSlots, is_rest: true }),
      );
    }

    i++;
  }

  return bar;
}

/** Merge consecutive rests within each bar. */
export function mergeAdjacentRests(bars: StrudelBar[]): StrudelBar[] {
  for (const bar of bars) {
    if (bar.notes.length < 2) continue;
    const merged: StrudelNote[] = [bar.notes[0]];
    for (let i = 1; i < bar.notes.length; i++) {
      const n = bar.notes[i];
      if (n.is_rest && merged[merged.length - 1].is_rest) {
        merged[merged.length - 1].slots += n.slots;
      } else {
        merged.push(n);
      }
    }
    bar.notes = merged;
  }
  return bars;
}

/** Pad partial bars with rests (anacrusis for first bar, trailing for others). */
export function fixPartialBars(
  bars: StrudelBar[],
  slotsPerBar: number,
): StrudelBar[] {
  if (bars.length === 0) return bars;

  for (let idx = 0; idx < bars.length; idx++) {
    const bar = bars[idx];
    const total = bar.notes.reduce((sum, n) => sum + n.slots, 0);
    if (total <= 0) {
      bar.notes = [
        makeStrudelNote({ name: "~", slots: slotsPerBar, is_rest: true }),
      ];
      continue;
    }
    if (total < slotsPerBar) {
      const diff = slotsPerBar - total;
      if (idx === 0) {
        // Anacrusis: prepend rest
        bar.notes.unshift(
          makeStrudelNote({ name: "~", slots: diff, is_rest: true }),
        );
      } else {
        // Trailing: append rest
        bar.notes.push(
          makeStrudelNote({ name: "~", slots: diff, is_rest: true }),
        );
      }
    }
  }
  return bars;
}
