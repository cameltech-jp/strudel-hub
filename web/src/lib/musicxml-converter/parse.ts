/**
 * Stage 1: Parse & Extract — load MusicXML (xml/mxl), extract parts and measures.
 */

import JSZip from "jszip";
import type { PartInfo, Note, Measure } from "./types";
import { makeNote, makeMeasure } from "./types";
import { parseXml, find, findAll, text, intVal, floatVal } from "./xml-helpers";

const STEP_SEMITONES: Record<string, number> = {
  C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11,
};

/** Load MusicXML from ArrayBuffer. Returns the parsed XML Document. */
export async function loadMusicXml(
  data: ArrayBuffer,
  filename: string,
): Promise<Document> {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "mxl") {
    return loadMxl(data);
  }
  const decoder = new TextDecoder("utf-8");
  const xmlString = decoder.decode(data);
  return parseXml(xmlString);
}

/** Load MusicXML from .mxl (ZIP) archive. */
async function loadMxl(data: ArrayBuffer): Promise<Document> {
  const zip = await JSZip.loadAsync(data);

  // Try to find rootfile from container.xml
  const containerFile = zip.file("META-INF/container.xml");
  if (containerFile) {
    try {
      const containerXml = await containerFile.async("string");
      const containerDoc = parseXml(containerXml);
      // Find rootfile element (with or without namespace)
      const rootfileEl =
        containerDoc.querySelector("rootfile") ??
        containerDoc.getElementsByTagName("rootfile")[0];
      if (rootfileEl) {
        const fullPath = rootfileEl.getAttribute("full-path");
        if (fullPath) {
          const rootFile = zip.file(fullPath);
          if (rootFile) {
            const xmlString = await rootFile.async("string");
            return parseXml(xmlString);
          }
        }
      }
    } catch {
      // Fall through to fallback
    }
  }

  // Fallback: find first .xml or .musicxml in archive (excluding META-INF)
  for (const [name, file] of Object.entries(zip.files)) {
    const lower = name.toLowerCase();
    if (
      (lower.endsWith(".xml") || lower.endsWith(".musicxml")) &&
      !name.includes("META-INF") &&
      !file.dir
    ) {
      const xmlString = await file.async("string");
      return parseXml(xmlString);
    }
  }

  throw new Error("No MusicXML file found in archive");
}

/** Convert <pitch> element to MIDI note number. */
function pitchToMidi(pitchEl: Element): number {
  const step = text(find(pitchEl, "step"));
  const alter = intVal(find(pitchEl, "alter"), 0);
  const octave = intVal(find(pitchEl, "octave"), 4);
  return (octave + 1) * 12 + (STEP_SEMITONES[step] ?? 0) + alter;
}

/** Parse a <note> element into a Note. */
function parseNote(noteEl: Element): Note {
  const n = makeNote();
  n.duration = intVal(find(noteEl, "duration"), 0);

  if (find(noteEl, "rest") !== null) n.is_rest = true;
  if (find(noteEl, "chord") !== null) n.is_chord = true;
  if (find(noteEl, "grace") !== null) {
    n.is_grace = true;
    n.duration = 0;
  }

  const pitchEl = find(noteEl, "pitch");
  if (pitchEl) n.midi_pitch = pitchToMidi(pitchEl);

  // Unpitched (drums)
  const unpitched = find(noteEl, "unpitched");
  if (unpitched) {
    const step = text(find(unpitched, "display-step"));
    const octave = intVal(find(unpitched, "display-octave"), 4);
    n.midi_pitch = (octave + 1) * 12 + (STEP_SEMITONES[step] ?? 0);
  }

  n.voice = intVal(find(noteEl, "voice"), 1);
  n.staff = intVal(find(noteEl, "staff"), 1);

  // Ties
  for (const tieEl of findAll(noteEl, "tie")) {
    const tieType = tieEl.getAttribute("type") ?? "";
    if (tieType === "start") n.tie_start = true;
    else if (tieType === "stop") n.tie_stop = true;
  }

  // Staccato
  const notations = find(noteEl, "notations");
  if (notations) {
    const artics = find(notations, "articulations");
    if (artics && find(artics, "staccato") !== null) {
      n.staccato = true;
    }
  }

  return n;
}

/** Parse <sound> element for tempo and navigation. */
function parseSound(soundEl: Element, m: Measure): void {
  const tempo = soundEl.getAttribute("tempo");
  if (tempo) {
    const t = parseFloat(tempo);
    if (!isNaN(t)) m.tempo = t;
  }

  if (soundEl.getAttribute("dacapo") === "yes") m.da_capo = true;
  if (soundEl.getAttribute("dalsegno")) m.dal_segno = true;
  if (soundEl.getAttribute("segno")) m.segno = true;
  if (soundEl.getAttribute("coda")) m.coda = true;
  if (soundEl.getAttribute("tocoda")) m.to_coda = true;
  if (soundEl.getAttribute("fine") === "yes") m.fine = true;
}

/** Parse <direction> for tempo and navigation (from nested <sound>). */
function parseDirection(directionEl: Element, m: Measure): void {
  const soundEl = find(directionEl, "sound");
  if (soundEl) parseSound(soundEl, m);
}

/** Parse <barline> for repeats and voltas. */
function parseBarline(barlineEl: Element, m: Measure): void {
  const repeatEl = find(barlineEl, "repeat");
  if (repeatEl) {
    const direction = repeatEl.getAttribute("direction") ?? "";
    if (direction === "forward") {
      m.repeat_forward = true;
    } else if (direction === "backward") {
      m.repeat_backward = true;
      const timesStr = repeatEl.getAttribute("times") ?? "2";
      const times = parseInt(timesStr, 10);
      m.repeat_times = isNaN(times) ? 2 : times;
    }
  }

  const endingEl = find(barlineEl, "ending");
  if (endingEl) {
    const numStr = endingEl.getAttribute("number") ?? "0";
    const etype = endingEl.getAttribute("type") ?? "";
    const num = parseInt(numStr.split(",")[0], 10) || 0;
    if (etype === "start") {
      m.ending_start = num;
    } else if (etype === "stop" || etype === "discontinue") {
      m.ending_stop = true;
    }
  }
}

/** Extract part metadata from <part-list>. */
export function extractPartInfo(root: Element): PartInfo[] {
  const parts: PartInfo[] = [];
  const partList = find(root, "part-list");
  if (!partList) return parts;

  for (const sp of findAll(partList, "score-part")) {
    const pid = sp.getAttribute("id") ?? "";
    const nameEl = find(sp, "part-name");
    const name = nameEl ? text(nameEl) : pid;

    const info: PartInfo = {
      part_id: pid,
      name,
      midi_program: 0,
      midi_channel: 0,
      volume: 0.8,
      pan: 0.5,
      is_drum: false,
      transpose_chromatic: 0,
    };

    const midiInst = find(sp, "midi-instrument");
    if (midiInst) {
      const ch = intVal(find(midiInst, "midi-channel"), 1);
      info.midi_channel = ch - 1;
      info.is_drum = info.midi_channel === 9;

      const prog = intVal(find(midiInst, "midi-program"), 1);
      info.midi_program = prog - 1;

      const vol = floatVal(find(midiInst, "volume"), 80.0);
      info.volume = Math.round((vol / 100.0) * 100) / 100;

      const panVal = floatVal(find(midiInst, "pan"), 0.0);
      info.pan = Math.round(((panVal + 180.0) / 360.0) * 100) / 100;
    }

    parts.push(info);
  }
  return parts;
}

/** Parse all measures for all parts. Returns Map<part_id, Measure[]>. */
export function parseMeasures(
  root: Element,
  partInfos: PartInfo[],
): Map<string, Measure[]> {
  const result = new Map<string, Measure[]>();
  const infoMap = new Map(partInfos.map((p) => [p.part_id, p]));

  for (const partEl of findAll(root, "part")) {
    const partId = partEl.getAttribute("id") ?? "";
    const info = infoMap.get(partId);
    const measures: Measure[] = [];

    let curDivisions = 1;
    let curBeats = 4;
    let curBeatType = 4;
    let transposeChromatic = 0;

    for (const measureEl of findAll(partEl, "measure")) {
      const m = makeMeasure({
        number: parseInt(measureEl.getAttribute("number") ?? "0", 10) || 0,
        divisions: curDivisions,
        beats: curBeats,
        beat_type: curBeatType,
      });

      for (let ci = 0; ci < measureEl.children.length; ci++) {
        const child = measureEl.children[ci];
        const tag = child.localName;

        if (tag === "attributes") {
          const divEl = find(child, "divisions");
          if (divEl) {
            curDivisions = intVal(divEl, curDivisions);
            m.divisions = curDivisions;
          }

          const timeEl = find(child, "time");
          if (timeEl) {
            curBeats = intVal(find(timeEl, "beats"), curBeats);
            curBeatType = intVal(find(timeEl, "beat-type"), curBeatType);
            m.beats = curBeats;
            m.beat_type = curBeatType;
          }

          const transEl = find(child, "transpose");
          if (transEl) {
            transposeChromatic = intVal(find(transEl, "chromatic"), 0);
            const octChange = intVal(find(transEl, "octave-change"), 0);
            transposeChromatic += octChange * 12;
            if (info) info.transpose_chromatic = transposeChromatic;
          }
        } else if (tag === "note") {
          const note = parseNote(child);
          if (info?.is_drum) note.drum_note = note.midi_pitch;
          m.notes.push(note);
        } else if (tag === "forward") {
          const dur = intVal(find(child, "duration"), 0);
          const voice = intVal(find(child, "voice"), 1);
          if (dur > 0) {
            m.notes.push(makeNote({ is_rest: true, duration: dur, voice }));
          }
        } else if (tag === "direction") {
          parseDirection(child, m);
        } else if (tag === "barline") {
          parseBarline(child, m);
        } else if (tag === "sound") {
          parseSound(child, m);
        }
      }

      measures.push(m);
    }
    result.set(partId, measures);
  }
  return result;
}
