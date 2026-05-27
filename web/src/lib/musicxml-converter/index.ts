/**
 * MusicXML to Strudel converter — browser-side TypeScript port.
 *
 * Converts MusicXML file data (.xml/.musicxml/.mxl) to Strudel code with
 * GM program/drum mapping, multi-part/multi-voice support, repeat/volta/
 * navigation expansion, key signature handling, and arrange() timeline.
 */

import { loadMusicXml, extractPartInfo, parseMeasures } from "./parse";
import { detectTitle, detectKeyAndFlats, generateStrudel } from "./emit";

/**
 * Convert MusicXML file data to Strudel live-coding syntax.
 *
 * @param data - Raw MusicXML file bytes (.xml, .musicxml, or .mxl)
 * @param filename - Original filename (used to determine file type from extension)
 * @returns Strudel code as a string
 */
export async function convertMusicXml(
  data: ArrayBuffer,
  filename: string,
): Promise<string> {
  const doc = await loadMusicXml(data, filename);
  const root = doc.documentElement;

  const title = detectTitle(root);
  const [keyName, useFlats] = detectKeyAndFlats(root);
  const partInfos = extractPartInfo(root);
  const allMeasures = parseMeasures(root, partInfos);

  return generateStrudel(partInfos, allMeasures, title, keyName, useFlats);
}
