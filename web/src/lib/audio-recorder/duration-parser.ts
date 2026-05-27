/**
 * Auto-detect recording duration from Strudel code.
 */

function countBarsInPattern(raw: string): number {
  const angleRegex = /<([^>]+)>/g;
  let best = 0;
  let angleMatch;
  while ((angleMatch = angleRegex.exec(raw)) !== null) {
    const content = angleMatch[1];
    const collapsed = content.replace(/\[[^\]]*\]/g, "X").replace(/\{[^}]*\}/g, "X");
    const elements = collapsed.trim().split(/\s+/).filter(Boolean);
    best = Math.max(best, elements.length);
  }
  return best;
}

function extractSlowMultiplier(code: string, matchEnd: number): number {
  const rest = code.slice(matchEnd, matchEnd + 500);
  const chainEnd = rest.search(/\n(?!\s*\.)/);
  const chain = chainEnd >= 0 ? rest.slice(0, chainEnd) : rest;
  const slowMatch = chain.match(/\.slow\(\s*(\d+(?:\.\d+)?)\s*\)/);
  return slowMatch ? parseFloat(slowMatch[1]) : 1;
}

function countCatCycles(code: string): number {
  let maxCycles = 0;
  const catRegex = /\bcat\s*\(/g;
  let match;
  while ((match = catRegex.exec(code)) !== null) {
    let depth = 1;
    let pos = match.index + match[0].length;
    while (pos < code.length && depth > 0) {
      if (code[pos] === "(") depth++;
      if (code[pos] === ")") depth--;
      pos++;
    }
    const content = code.slice(match.index + match[0].length, pos - 1);
    let count = 0;
    const stringRegex = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
    while (stringRegex.exec(content) !== null) count++;
    maxCycles = Math.max(maxCycles, count);
  }
  return maxCycles;
}

/**
 * Parse Strudel code and estimate the duration in seconds for one full playthrough.
 */
export function parseDurationFromCode(code: string): number {
  let bpm = 120;
  let beatsPerBar = 4;

  const cpmMatch = code.match(/setcpm\(\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+)\s*)?\)/i);
  if (cpmMatch) {
    bpm = parseFloat(cpmMatch[1]);
    if (cpmMatch[2]) beatsPerBar = parseInt(cpmMatch[2], 10);
  }

  const cpsMatch = code.match(/setcps\(\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?))?\s*\)/i);
  if (cpsMatch) {
    let cps = parseFloat(cpsMatch[1]);
    if (cpsMatch[2]) cps /= parseFloat(cpsMatch[2]);
    bpm = cps * 60 * 4;
  }

  let maxBars = 0;
  let match;

  // Count bars from arrange() entries
  const arrangeRegex = /\barrange\s*\(/g;
  while ((match = arrangeRegex.exec(code)) !== null) {
    let depth = 1;
    let pos = match.index + match[0].length;
    while (pos < code.length && depth > 0) {
      if (code[pos] === "(") depth++;
      if (code[pos] === ")") depth--;
      pos++;
    }
    const content = code.slice(match.index + match[0].length, pos - 1);
    let totalCycles = 0;
    const entryRegex = /\[\s*(\d+(?:\.\d+)?)\s*,/g;
    let entryMatch;
    while ((entryMatch = entryRegex.exec(content)) !== null) {
      totalCycles += parseFloat(entryMatch[1]);
    }
    maxBars = Math.max(maxBars, totalCycles);
  }

  // Count bars from note/s/struct/gain patterns with .slow(N) multiplier
  const patternRegex = /\b(?:note|s|struct|gain)\s*\(\s*["`]([^"`]+)["`]/gs;
  while ((match = patternRegex.exec(code)) !== null) {
    const bars = countBarsInPattern(match[1]);
    const slow = extractSlowMultiplier(code, match.index + match[0].length);
    maxBars = Math.max(maxBars, bars * slow);
  }

  const dotPatternRegex = /\.(?:note|s|struct|gain)\s*\(\s*["`]([^"`]+)["`]/gs;
  while ((match = dotPatternRegex.exec(code)) !== null) {
    const bars = countBarsInPattern(match[1]);
    const slow = extractSlowMultiplier(code, match.index + match[0].length);
    maxBars = Math.max(maxBars, bars * slow);
  }

  // Count bars from chord patterns
  const chordRegex = /\bchord\s*\(\s*"([^"]+)"\s*\)/g;
  while ((match = chordRegex.exec(code)) !== null) {
    const chordCount = match[1].replace(/[<>]/g, "").trim().split(/\s+/).length;
    maxBars = Math.max(maxBars, chordCount);
  }

  // chord(variable) — resolve let declarations
  const lets: Record<string, string> = {};
  const letRegex = /let\s+(\w+)\s*=\s*"([^"]+)"/g;
  while ((match = letRegex.exec(code)) !== null) {
    lets[match[1]] = match[2];
  }
  const chordVarRegex = /\bchord\s*\(\s*(\w+)\s*\)/g;
  while ((match = chordVarRegex.exec(code)) !== null) {
    const val = lets[match[1]];
    if (val) {
      const chordCount = val.replace(/[<>]/g, "").trim().split(/\s+/).length;
      maxBars = Math.max(maxBars, chordCount);
    }
  }

  // Count cycles from cat("...", "...", ...)
  maxBars = Math.max(maxBars, countCatCycles(code));

  const totalBars = maxBars || 15;
  return Math.ceil(totalBars * (60 / bpm) * beatsPerBar);
}
