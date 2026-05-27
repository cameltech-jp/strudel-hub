/**
 * Stage 3: Serialize MusicPart[] into MusicXML and package as .mxl ZIP.
 */

import JSZip from "jszip";
import type { MusicPart, NoteEvent, Warning } from "./types";
import { FIFTHS_TO_KEY } from "../musicxml-converter/constants";

// ── Constants ─────────────────────────────────────────────────────────────

/** Divisions per quarter note — 48 supports triplets, 16ths, 32nds, 64ths cleanly. */
const DIVISIONS = 48;

/** Duration → MusicXML note type name. Based on DIVISIONS=48 per quarter note. */
const DURATION_TO_TYPE: Record<number, string> = {
  768: "long",       // 4 whole notes
  384: "breve",      // 2 whole notes
  192: "whole",      // 48 * 4
  96: "half",        // 48 * 2
  72: "half",        // dotted half (96 * 3/4)
  48: "quarter",     // 48
  36: "quarter",     // dotted quarter (48 * 3/4)
  24: "eighth",      // 48 / 2
  18: "eighth",      // dotted eighth
  16: "eighth",      // triplet quarter (48/3)
  12: "16th",        // 48 / 4
  6: "32nd",         // 48 / 8
  3: "64th",         // 48 / 16
};

const DOTTED_DURATIONS = new Set([72, 36, 18]);

// ── Reverse key lookup ────────────────────────────────────────────────────

const KEY_TO_FIFTHS: Record<string, number> = {};
// Standard FIFTHS_TO_KEY: fifths → [keyName, useFlats]
for (const [fifths, entry] of Object.entries(FIFTHS_TO_KEY)) {
  const keyName = (entry as [string, boolean])[0];
  KEY_TO_FIFTHS[keyName] = Number(fifths);
}
// Also handle minor keys
const MINOR_FIFTHS: Record<string, number> = {
  Am: 0, Em: 1, Bm: 2, "F#m": 3, "C#m": 4, "G#m": 5, "D#m": 6, "A#m": 7,
  Dm: -1, Gm: -2, Cm: -3, Fm: -4, Bbm: -5, Ebm: -6, Abm: -7,
};
Object.assign(KEY_TO_FIFTHS, MINOR_FIFTHS);

// ── MIDI → MusicXML pitch helpers ─────────────────────────────────────────

const STEP_NAMES = ["C", "C", "D", "D", "E", "F", "F", "G", "G", "A", "A", "B"];
const STEP_ALTERS = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];

function midiToStep(midi: number): { step: string; alter: number; octave: number } {
  const octave = Math.floor(midi / 12) - 1;
  const semitone = ((midi % 12) + 12) % 12;
  return {
    step: STEP_NAMES[semitone],
    alter: STEP_ALTERS[semitone],
    octave,
  };
}

function getNoteType(durationTicks: number): string | null {
  // Try direct lookup
  if (DURATION_TO_TYPE[durationTicks]) return DURATION_TO_TYPE[durationTicks];

  // For larger values, try reducing
  if (durationTicks >= 16 && durationTicks % 16 === 0) return "whole";
  if (durationTicks >= 8 && durationTicks % 8 === 0) return "half";

  return null;
}

function isDotted(durationTicks: number): boolean {
  return DOTTED_DURATIONS.has(durationTicks);
}

// ── XML string builder helpers ────────────────────────────────────────────

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function el(tag: string, children: string): string {
  return `<${tag}>${children}</${tag}>`;
}

function elAttr(tag: string, attrs: Record<string, string>, children: string): string {
  const attrStr = Object.entries(attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join("");
  return `<${tag}${attrStr}>${children}</${tag}>`;
}

function selfClose(tag: string, attrs?: Record<string, string>): string {
  const attrStr = attrs
    ? Object.entries(attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join("")
    : "";
  return `<${tag}${attrStr}/>`;
}

// ── MusicXML document builder ─────────────────────────────────────────────

/** Build the <part-list> section. */
function buildPartList(parts: MusicPart[]): string {
  let xml = "";
  for (const part of parts) {
    const instrId = `${part.id}-I1`;
    const midiChannel = part.midiChannel + 1; // MusicXML is 1-based
    const midiProgram = part.midiProgram + 1;
    const volume = Math.round(part.gain * 100);
    // MusicXML pan: -90 to 90 (center=0); our pan: 0-1 (center=0.5)
    const pan = Math.round((part.pan - 0.5) * 180);

    xml += elAttr("score-part", { id: part.id },
      el("part-name", esc(part.name)) +
      elAttr("score-instrument", { id: instrId },
        el("instrument-name", esc(part.name))
      ) +
      elAttr("midi-instrument", { id: instrId },
        el("midi-channel", String(midiChannel)) +
        el("midi-program", String(midiProgram)) +
        el("volume", String(volume)) +
        el("pan", String(pan))
      )
    );
  }
  return el("part-list", xml);
}

/** Convert NoteEvent[] → measure-bucketed structure. */
function bucketIntoMeasures(
  events: NoteEvent[],
  beatsPerBar: number,
): { measureNum: number; events: NoteEvent[] }[] {
  const ticksPerMeasure = beatsPerBar * DIVISIONS;

  // Find the total duration
  let maxTick = 0;
  for (const ev of events) {
    const endTick = Math.round((ev.startBeat + ev.durationBeats) * DIVISIONS);
    if (endTick > maxTick) maxTick = endTick;
  }

  const numMeasures = Math.max(1, Math.ceil(maxTick / ticksPerMeasure));
  const measures: { measureNum: number; events: NoteEvent[] }[] = [];

  for (let m = 0; m < numMeasures; m++) {
    measures.push({ measureNum: m + 1, events: [] });
  }

  // Split events into measures, handling ties across barlines
  for (const ev of events) {
    if (ev.isRest && ev.durationBeats <= 0) continue;

    const startTick = Math.round(ev.startBeat * DIVISIONS);
    const endTick = Math.round((ev.startBeat + ev.durationBeats) * DIVISIONS);

    let currentTick = startTick;
    let isFirst = true;

    while (currentTick < endTick) {
      const measureIdx = Math.floor(currentTick / ticksPerMeasure);
      if (measureIdx >= numMeasures) break;

      const measureEndTick = (measureIdx + 1) * ticksPerMeasure;
      const segmentEnd = Math.min(endTick, measureEndTick);
      const segmentDuration = segmentEnd - currentTick;

      if (segmentDuration <= 0) break;

      const needsTieStart = !ev.isRest && segmentEnd < endTick;
      const needsTieStop = !ev.isRest && !isFirst;

      // Store tie info in a way we can access during XML generation
      const noteEvent: NoteEvent & { _tieStart?: boolean; _tieStop?: boolean; _startTick?: number; _durationTicks?: number } = {
        ...ev,
        startBeat: currentTick / DIVISIONS,
        durationBeats: segmentDuration / DIVISIONS,
      };
      (noteEvent as MeasureNoteEvent)._tieStart = needsTieStart;
      (noteEvent as MeasureNoteEvent)._tieStop = needsTieStop;
      (noteEvent as MeasureNoteEvent)._startTick = currentTick - measureIdx * ticksPerMeasure;
      (noteEvent as MeasureNoteEvent)._durationTicks = segmentDuration;

      measures[measureIdx].events.push(noteEvent);
      currentTick = segmentEnd;
      isFirst = false;
    }
  }

  return measures;
}

/** Extended NoteEvent with measure-local metadata. */
interface MeasureNoteEvent extends NoteEvent {
  _tieStart?: boolean;
  _tieStop?: boolean;
  _startTick?: number;
  _durationTicks?: number;
}

/** Build XML for a single <note> element. */
function buildNote(ev: MeasureNoteEvent, isDrum: boolean): string {
  let xml = "";

  // Chord marker (second+ simultaneous notes)
  if (ev.isChord) {
    xml += selfClose("chord");
  }

  // Pitch or rest
  if (ev.isRest) {
    xml += selfClose("rest");
  } else if (isDrum) {
    // Use <pitch> for drum notes so the forward converter can recover the exact
    // MIDI note via step+alter+octave (channel 10 still identifies it as drums).
    // <unpitched> only carries display-step/octave with no alter, which loses
    // sharps/flats on round-trip.
    const { step, alter, octave } = midiToStep(ev.midi);
    let pitchXml = el("step", step);
    if (alter !== 0) pitchXml += el("alter", String(alter));
    pitchXml += el("octave", String(octave));
    xml += el("pitch", pitchXml);
  } else {
    const { step, alter, octave } = midiToStep(ev.midi);
    let pitchXml = el("step", step);
    if (alter !== 0) pitchXml += el("alter", String(alter));
    pitchXml += el("octave", String(octave));
    xml += el("pitch", pitchXml);
  }

  // Duration (in divisions)
  const durationTicks = ev._durationTicks ?? Math.round(ev.durationBeats * DIVISIONS);
  xml += el("duration", String(Math.max(1, durationTicks)));

  // Tie elements
  if (ev._tieStart) xml += selfClose("tie", { type: "start" });
  if (ev._tieStop) xml += selfClose("tie", { type: "stop" });

  // Voice
  xml += el("voice", "1");

  // Note type
  const noteType = getNoteType(durationTicks);
  if (noteType) xml += el("type", noteType);

  // Dot
  if (isDotted(durationTicks)) xml += selfClose("dot");

  // Staff
  xml += el("staff", "1");

  // Tied notations
  if (ev._tieStart || ev._tieStop) {
    let notations = "";
    if (ev._tieStop) notations += selfClose("tied", { type: "stop" });
    if (ev._tieStart) notations += selfClose("tied", { type: "start" });
    xml += el("notations", notations);
  }

  // Notehead for drums
  if (isDrum && !ev.isRest) {
    xml += el("notehead", "x");
  }

  return el("note", xml);
}

/** Build a <measure> element. */
function buildMeasure(
  measureNum: number,
  events: MeasureNoteEvent[],
  beatsPerBar: number,
  beatType: number,
  bpm: number,
  keyFifths: number,
  isDrum: boolean,
  isFirst: boolean,
): string {
  let xml = "";

  // First measure: attributes + direction
  if (isFirst) {
    let attrs = "";
    attrs += el("divisions", String(DIVISIONS));
    attrs += el("key", el("fifths", String(keyFifths)));
    attrs += el("time", el("beats", String(beatsPerBar)) + el("beat-type", String(beatType)));

    if (isDrum) {
      attrs += el("clef", el("sign", "percussion"));
    } else {
      attrs += el("clef", el("sign", "G") + el("line", "2"));
    }
    xml += el("attributes", attrs);

    // Tempo direction
    xml += elAttr("direction", { placement: "above" },
      el("direction-type",
        el("metronome",
          el("beat-unit", "quarter") +
          el("per-minute", String(Math.round(bpm)))
        )
      ) +
      selfClose("sound", { tempo: String(Math.round(bpm)) })
    );
  }

  // Sort events by start tick, then non-chord before chord
  const sortedEvents = [...events].sort((a, b) => {
    const tickA = a._startTick ?? 0;
    const tickB = b._startTick ?? 0;
    if (tickA !== tickB) return tickA - tickB;
    // Non-chord (primary) notes first
    if (a.isChord !== b.isChord) return a.isChord ? 1 : -1;
    return 0;
  });

  // Fill gaps with rests
  const ticksPerMeasure = beatsPerBar * DIVISIONS;
  let currentTick = 0;
  const filledEvents: MeasureNoteEvent[] = [];

  for (const ev of sortedEvents) {
    const evStartTick = ev._startTick ?? 0;

    // Skip chord notes for gap-filling (they share time with their primary note)
    if (ev.isChord) {
      filledEvents.push(ev);
      continue;
    }

    if (evStartTick > currentTick) {
      const gapDuration = evStartTick - currentTick;
      filledEvents.push({
        startBeat: currentTick / DIVISIONS,
        durationBeats: gapDuration / DIVISIONS,
        midi: 0,
        isRest: true,
        isDrum: false,
        isChord: false,
        _startTick: currentTick,
        _durationTicks: gapDuration,
      });
    }
    filledEvents.push(ev);
    const evDuration = ev._durationTicks ?? Math.round(ev.durationBeats * DIVISIONS);
    currentTick = evStartTick + evDuration;
  }

  // Fill trailing gap
  if (currentTick < ticksPerMeasure) {
    const gapDuration = ticksPerMeasure - currentTick;
    filledEvents.push({
      startBeat: currentTick / DIVISIONS,
      durationBeats: gapDuration / DIVISIONS,
      midi: 0,
      isRest: true,
      isDrum: false,
      isChord: false,
      _startTick: currentTick,
      _durationTicks: gapDuration,
    });
  }

  for (const ev of filledEvents) {
    xml += buildNote(ev, isDrum);
  }

  return elAttr("measure", { number: String(measureNum) }, xml);
}

/** Build a complete <part> element. */
function buildPart(
  part: MusicPart,
  bpm: number,
  beatsPerBar: number,
  beatType: number,
  keyFifths: number,
): string {
  const measures = bucketIntoMeasures(part.events, beatsPerBar);

  // Ensure at least one measure
  if (measures.length === 0) {
    measures.push({ measureNum: 1, events: [] });
  }

  let xml = "";
  for (let i = 0; i < measures.length; i++) {
    const m = measures[i];
    xml += buildMeasure(
      m.measureNum,
      m.events as MeasureNoteEvent[],
      beatsPerBar,
      beatType,
      bpm,
      keyFifths,
      part.isDrum,
      i === 0,
    );
  }

  return elAttr("part", { id: part.id }, xml);
}

// ── Public API ────────────────────────────────────────────────────────────

/** Serialize MusicPart[] to a MusicXML string. */
export function serializeMusicXml(
  parts: MusicPart[],
  title: string,
  bpm: number,
  beatsPerBar: number,
  beatType: number,
  keyName: string,
): string {
  const keyFifths = KEY_TO_FIFTHS[keyName] ?? 0;

  let body = "";
  body += el("work", el("work-title", esc(title)));
  body += el("identification",
    el("encoding",
      el("software", "StrudelHub") +
      el("encoding-date", new Date().toISOString().slice(0, 10))
    )
  );

  body += buildPartList(parts);

  for (const part of parts) {
    body += buildPart(part, bpm, beatsPerBar, beatType, keyFifths);
  }

  const xmlDecl = '<?xml version="1.0" encoding="UTF-8"?>';
  const doctype = '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">';

  return `${xmlDecl}\n${doctype}\n${elAttr("score-partwise", { version: "4.0" }, body)}`;
}

/** Package a MusicXML string as .mxl (ZIP) Blob. */
export async function packageMxl(musicXmlString: string): Promise<Blob> {
  const zip = new JSZip();

  // container.xml pointing to the rootfile
  const containerXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<container>",
    "  <rootfiles>",
    '    <rootfile full-path="score.xml" media-type="application/vnd.recordare.musicxml+xml"/>',
    "  </rootfiles>",
    "</container>",
  ].join("\n");

  zip.file("META-INF/container.xml", containerXml);
  zip.file("score.xml", musicXmlString);

  return zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.recordare.musicxml+zip",
  });
}

/** Emit MusicXML and package as .mxl Blob. */
export async function emitMxl(
  parts: MusicPart[],
  title: string,
  bpm: number,
  beatsPerBar: number,
  beatType: number,
  keyName: string,
  warnings: Warning[],
): Promise<Blob> {
  if (parts.length === 0) {
    warnings.push({ message: "No musical parts found — generated empty MusicXML" });
  }

  const xmlString = serializeMusicXml(parts, title, bpm, beatsPerBar, beatType, keyName);
  return packageMxl(xmlString);
}
