export interface PartInfo {
  part_id: string;
  name: string;
  midi_program: number; // 0-based GM program
  midi_channel: number; // 0-based (9 = drums)
  volume: number; // 0.0-1.0
  pan: number; // 0.0-1.0 (0=left, 0.5=center, 1=right)
  is_drum: boolean;
  transpose_chromatic: number; // semitones to add for concert pitch
}

export interface Note {
  midi_pitch: number; // MIDI semitone (C4=60)
  duration: number; // duration in divisions
  is_rest: boolean;
  is_chord: boolean; // starts at same time as previous note
  is_grace: boolean;
  voice: number;
  staff: number;
  tie_start: boolean;
  tie_stop: boolean;
  staccato: boolean;
  drum_note: number; // percussion MIDI note (-1 = not a drum)
}

export interface Measure {
  number: number;
  notes: Note[];
  beats: number;
  beat_type: number;
  divisions: number;
  tempo: number; // 0 = no change
  repeat_forward: boolean;
  repeat_backward: boolean;
  repeat_times: number;
  ending_start: number; // volta number (0 = none)
  ending_stop: boolean;
  segno: boolean;
  coda: boolean;
  to_coda: boolean;
  dal_segno: boolean;
  da_capo: boolean;
  fine: boolean;
}

export interface StrudelNote {
  name: string; // e.g. "c4", "bb3", "~" for rest, "chord"
  slots: number; // duration in slot units
  is_rest: boolean;
  is_chord: boolean;
  chord_names: string[];
}

export interface StrudelBar {
  notes: StrudelNote[];
}

export interface MeasureGroup {
  notes: Note[];
  measures: Measure[];
  totalSlots: number;
  cycles: number;
}

/** Compute total cycle duration for a group of measures. 1 cycle = 4 beats. */
export function computeGroupCycles(measures: Measure[]): number {
  let totalBeats = 0;
  for (const m of measures) {
    totalBeats += m.beats * (4 / m.beat_type);
  }
  return totalBeats / 4;
}

/** Compute total slots for a group of measures. */
export function computeGroupSlots(measures: Measure[]): number {
  let total = 0;
  for (const m of measures) {
    total += Math.floor((m.beats * 4 * m.divisions) / m.beat_type);
  }
  return total;
}

export function makeNote(overrides?: Partial<Note>): Note {
  return {
    midi_pitch: 60,
    duration: 1,
    is_rest: false,
    is_chord: false,
    is_grace: false,
    voice: 1,
    staff: 1,
    tie_start: false,
    tie_stop: false,
    staccato: false,
    drum_note: -1,
    ...overrides,
  };
}

export function makeMeasure(overrides?: Partial<Measure>): Measure {
  return {
    number: 0,
    notes: [],
    beats: 4,
    beat_type: 4,
    divisions: 1,
    tempo: 0,
    repeat_forward: false,
    repeat_backward: false,
    repeat_times: 2,
    ending_start: 0,
    ending_stop: false,
    segno: false,
    coda: false,
    to_coda: false,
    dal_segno: false,
    da_capo: false,
    fine: false,
    ...overrides,
  };
}

export function makeStrudelNote(overrides?: Partial<StrudelNote>): StrudelNote {
  return {
    name: "~",
    slots: 1,
    is_rest: false,
    is_chord: false,
    chord_names: [],
    ...overrides,
  };
}
