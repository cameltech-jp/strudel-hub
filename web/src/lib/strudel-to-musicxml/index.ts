/**
 * Strudel → MusicXML converter — browser-side TypeScript.
 *
 * Converts Strudel live-coding syntax to MusicXML (.mxl) format.
 * Supports the structured output of the forward MusicXML→Strudel converter
 * as well as hand-written Strudel using standard mini-notation.
 */

import type { ConvertResult } from "./types";
import { parseStrudel } from "./parse";
import { convertToParts } from "./convert";
import { emitMxl } from "./emit";

/**
 * Convert Strudel code to a MusicXML .mxl file.
 *
 * @param code - Strudel JS source code
 * @param title - Title for the MusicXML document (e.g. session name)
 * @returns Blob of the .mxl ZIP file and any conversion warnings
 */
export async function convertToMusicXml(
  code: string,
  title: string,
): Promise<ConvertResult> {
  const doc = parseStrudel(code);
  const warnings = [...doc.warnings];

  const parts = convertToParts(doc, warnings);

  const blob = await emitMxl(
    parts,
    title,
    doc.bpm,
    doc.beatsPerBar,
    doc.beatType,
    doc.keyName,
    warnings,
  );

  return { blob, warnings };
}
