/**
 * Extract sound/bank names from Strudel code for sample preloading.
 */

const SYNTH_ENGINES = new Set([
  "sine", "sawtooth", "square", "triangle",
  "white", "brown", "pink", "supersaw",
]);

function parseMiniNotation(raw: string): Set<string> {
  const names = new Set<string>();
  const tokens = raw.split(/[\s,]+/);
  for (const token of tokens) {
    const clean = token
      .replace(/[[\]<>{}()|]/g, " ")
      .split(/\s+/)
      .map((t) => t.replace(/[*/@:?!].*$/, ""))
      .filter(Boolean);
    for (const c of clean) {
      if (/[a-zA-Z]/.test(c) && c !== "~") {
        names.add(c.replace(/^[^a-zA-Z_]+|[^a-zA-Z0-9_]+$/g, ""));
      }
    }
  }
  return names;
}

export function extractSounds(code: string): { sounds: string[]; banks: string[] } {
  const sounds = new Set<string>();
  const banks = new Set<string>();

  const soundPatterns = [
    /\.s\(\s*["'`]([\s\S]*?)["'`]\s*\)/g,
    /\.sound\(\s*["'`]([\s\S]*?)["'`]\s*\)/g,
    /(?:^|[^.\w])s\(\s*["'`]([\s\S]*?)["'`]\s*\)/gm,
    /(?:^|[^.\w])sound\(\s*["'`]([\s\S]*?)["'`]\s*\)/gm,
  ];

  for (const pattern of soundPatterns) {
    let match;
    while ((match = pattern.exec(code)) !== null) {
      for (const name of parseMiniNotation(match[1])) {
        if (!SYNTH_ENGINES.has(name)) sounds.add(name);
      }
    }
  }

  const bankPattern = /\.?bank\(\s*["'`]([\s\S]*?)["'`]\s*\)/g;
  let match;
  while ((match = bankPattern.exec(code)) !== null) {
    const bankName = match[1].trim();
    if (bankName) banks.add(bankName);
  }

  const samplesObjPattern = /samples\(\s*\{([\s\S]*?)\}/g;
  while ((match = samplesObjPattern.exec(code)) !== null) {
    const objBody = match[1];
    const keyPattern = /(?:["']([^"']+)["']|(\w+))\s*:/g;
    let keyMatch;
    while ((keyMatch = keyPattern.exec(objBody)) !== null) {
      const key = keyMatch[1] || keyMatch[2];
      if (key) sounds.add(key);
    }
  }

  return { sounds: [...sounds], banks: [...banks] };
}

export function buildPreloadCode(sounds: string[], banks: string[]): string | null {
  const parts: string[] = [];
  if (sounds.length > 0) {
    parts.push(`sound("${sounds.join(" ")}").gain(0.01)`);
  }
  const commonDrums = "bd sd hh cp oh cr rd lt mt ht";
  for (const bank of banks) {
    parts.push(`sound("${commonDrums}").bank("${bank}").gain(0.01)`);
  }
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0] + "\n";
  return `stack(\n  ${parts.join(",\n  ")}\n)\n`;
}
