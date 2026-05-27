/**
 * Stage 1: Parse Strudel JS source code into a StrudelDocument.
 *
 * Two responsibilities:
 * 1. JS-level scanning: extract tempo, voice declarations, arrange blocks, stack
 * 2. Mini-notation parsing: recursive descent parser for the pattern strings
 */

import type {
  MiniNode,
  MiniNoteNode,
  MiniRestNode,
  MiniChordNode,
  MiniSequenceNode,
  MiniAlternateNode,
  VoiceDecl,
  ArrangeEntry,
  ArrangeDecl,
  StrudelDocument,
  Warning,
} from "./types";

// ── Mini-notation parser ──────────────────────────────────────────────────

/** Recursive descent parser for Strudel mini-notation strings. */
class MiniParser {
  private pos = 0;
  private readonly src: string;

  constructor(src: string) {
    this.src = src;
  }

  parse(): MiniNode {
    const children = this.parseSequenceItems("");
    if (children.length === 1) return children[0];
    return { kind: "sequence", children, weight: 1, speed: 1 };
  }

  private peek(): string {
    return this.pos < this.src.length ? this.src[this.pos] : "";
  }

  private consume(): string {
    return this.src[this.pos++] ?? "";
  }

  private skipSpaces(): void {
    while (this.pos < this.src.length && this.src[this.pos] === " ") {
      this.pos++;
    }
  }

  private parseSequenceItems(closingDelim: string): MiniNode[] {
    const items: MiniNode[] = [];
    this.skipSpaces();
    while (this.pos < this.src.length) {
      const ch = this.peek();
      if (ch === closingDelim) break;
      if (ch === " ") {
        this.skipSpaces();
        continue;
      }
      const item = this.parseItem();
      if (item) {
        items.push(item);
      } else {
        this.pos++; // skip unrecognized character to avoid infinite loop
      }
    }
    return items;
  }

  private parseItem(): MiniNode | null {
    const atom = this.parseAtom();
    if (!atom) return null;
    return this.parseModifiers(atom);
  }

  private parseAtom(): MiniNode | null {
    const ch = this.peek();
    if (ch === "") return null;

    if (ch === "[") return this.parseSquareBracket();
    if (ch === "<") return this.parseAngleBracket();
    if (ch === "(") return this.parseParens();
    if (ch === "~") return this.parseRest();
    return this.parseLeaf();
  }

  private parseSquareBracket(): MiniNode {
    this.consume(); // '['

    // Peek ahead to determine chord vs. sequence:
    // Chord: has commas at top level (e.g. [c4,e4,g4] or [c4, e4, g4])
    const start = this.pos;
    let depth = 1;
    let hasComma = false;
    while (this.pos < this.src.length && depth > 0) {
      const c = this.src[this.pos];
      if (c === "[" || c === "<" || c === "(") depth++;
      else if (c === "]" || c === ">" || c === ")") depth--;
      else if (depth === 1 && c === ",") hasComma = true;
      if (depth > 0) this.pos++;
    }

    // Reset and parse properly
    this.pos = start;

    if (hasComma) {
      return this.parseChordContent();
    }
    return this.parseGroupContent();
  }

  private parseChordContent(): MiniChordNode {
    // Parse comma-separated note names until ']', tolerating spaces around commas
    const members: string[] = [];
    let current = "";
    while (this.pos < this.src.length) {
      const ch = this.peek();
      if (ch === "]") {
        this.consume();
        break;
      }
      if (ch === "," || ch === " ") {
        this.consume();
        if (ch === ",") {
          if (current.trim()) members.push(current.trim());
          current = "";
        }
      } else {
        current += this.consume();
      }
    }
    if (current.trim()) members.push(current.trim());
    return { kind: "chord", members, weight: 1, speed: 1 };
  }

  private parseGroupContent(): MiniSequenceNode {
    const children = this.parseSequenceItems("]");
    if (this.peek() === "]") this.consume();
    return { kind: "sequence", children, weight: 1, speed: 1 };
  }

  private parseAngleBracket(): MiniAlternateNode {
    this.consume(); // '<'
    const choices = this.parseSequenceItems(">");
    if (this.peek() === ">") this.consume();
    return { kind: "alternate", choices, weight: 1 };
  }

  private parseParens(): MiniNode {
    this.consume(); // '('
    const children = this.parseSequenceItems(")");
    if (this.peek() === ")") this.consume();
    if (children.length === 1) return children[0];
    return { kind: "sequence", children, weight: 1, speed: 1 };
  }

  private parseRest(): MiniRestNode {
    this.consume(); // '~'
    return { kind: "rest", weight: 1 };
  }

  private parseLeaf(): MiniNoteNode | null {
    let value = "";
    while (this.pos < this.src.length) {
      const ch = this.peek();
      if (" []<>()@*/,!".includes(ch)) break;
      value += this.consume();
    }
    if (!value) return null;
    return { kind: "note", value, weight: 1, speed: 1 };
  }

  private parseModifiers(node: MiniNode): MiniNode {
    // @N weight
    if (this.peek() === "@") {
      this.consume();
      const num = this.parseNumber();
      node.weight = num > 0 ? num : 1;
    }

    // *N fast
    if (this.peek() === "*") {
      this.consume();
      const num = this.parseNumber();
      if (num > 0 && "speed" in node) {
        node.speed = num;
      }
    }

    // /N slow
    if (this.peek() === "/") {
      this.consume();
      const num = this.parseNumber();
      if (num > 0 && "speed" in node) {
        node.speed = 1 / num;
      }
    }

    // !N replicate — expand into a sequence of N copies
    if (this.peek() === "!") {
      this.consume();
      const num = this.parseNumber();
      if (num > 1 && Number.isInteger(num)) {
        const children: MiniNode[] = [];
        for (let i = 0; i < num; i++) {
          children.push({ ...node, weight: node.weight });
        }
        return { kind: "sequence", children, weight: 1, speed: 1 };
      }
    }

    return node;
  }

  private parseNumber(): number {
    let s = "";
    while (this.pos < this.src.length) {
      const ch = this.peek();
      if ((ch >= "0" && ch <= "9") || ch === ".") {
        s += this.consume();
      } else {
        break;
      }
    }
    return parseFloat(s) || 0;
  }
}

/** Parse a mini-notation string into an AST. */
export function parseMiniNotation(src: string): MiniNode {
  return new MiniParser(src.trim()).parse();
}

// ── JS-level Strudel source scanner ───────────────────────────────────────

const WARNED_TRANSFORMS = [
  "rev", "jux", "chunk", "degradeBy", "degrade",
  "sometimes", "often", "rarely", "almostAlways", "almostNever",
  "every", "when", "iter", "palindrome", "press", "off",
  "echo", "delay", "reverb", "distort", "vowel", "lpf", "hpf",
  "add", "sub", "mul",
];

/**
 * Extract top-level .fast(N) and .slow(N) from a method chain string.
 * Ignores .slow()/.fast() nested inside arguments like .lpf(sine.slow(4)).
 */
function extractChainSpeedFactor(chainStr: string): number {
  let factor = 1;
  let depth = 0;
  for (let i = 0; i < chainStr.length; i++) {
    if (chainStr[i] === "(") depth++;
    else if (chainStr[i] === ")") depth--;
    // Only match at top level (depth 0 when we see the dot)
    if (depth === 0 && chainStr[i] === ".") {
      const rest = chainStr.slice(i);
      const fastM = rest.match(/^\.fast\(\s*([\d.]+)\s*\)/);
      if (fastM) { factor *= parseFloat(fastM[1]) || 1; continue; }
      const slowM = rest.match(/^\.slow\(\s*([\d.]+)\s*\)/);
      if (slowM) { factor /= parseFloat(slowM[1]) || 1; continue; }
    }
  }
  return factor;
}

/** Join continuation lines (indented .chain() calls) back onto the preceding let. */
function joinContinuations(code: string): string {
  return code.replace(/\n(\s+\.)/g, " .");
}

function parseTempo(code: string): { bpm: number; beatsPerBar: number; beatType: number } {
  // setcpm(120/4) — case-insensitive
  const cpmMatch = code.match(/setcpm\(\s*([\d.]+)\s*\/\s*([\d.]+)\s*\)/i);
  if (cpmMatch) {
    const bpm = parseFloat(cpmMatch[1]);
    const beatsPerBar = parseFloat(cpmMatch[2]);
    return { bpm, beatsPerBar, beatType: 4 };
  }

  // setcpm(120) — no divisor, assume 4/4 time
  const cpmSimple = code.match(/setcpm\(\s*([\d.]+)\s*\)/i);
  if (cpmSimple) {
    const cpm = parseFloat(cpmSimple[1]);
    const beatsPerBar = 4;
    return { bpm: cpm * beatsPerBar, beatsPerBar, beatType: 4 };
  }

  // setcps(0.5) or setcps(30/180) — case-insensitive, supports division
  const cpsDivMatch = code.match(/setcps\(\s*([\d.]+)\s*\/\s*([\d.]+)\s*\)/i);
  if (cpsDivMatch) {
    const cps = parseFloat(cpsDivMatch[1]) / parseFloat(cpsDivMatch[2]);
    const beatsPerBar = 4;
    const bpm = cps * 60 * beatsPerBar;
    return { bpm, beatsPerBar, beatType: 4 };
  }

  const cpsMatch = code.match(/setcps\(\s*([\d.]+)\s*\)/i);
  if (cpsMatch) {
    const cps = parseFloat(cpsMatch[1]);
    const beatsPerBar = 4;
    const bpm = cps * 60 * beatsPerBar;
    return { bpm, beatsPerBar, beatType: 4 };
  }

  return { bpm: 120, beatsPerBar: 4, beatType: 4 };
}

function parseKeyName(code: string): string {
  const match = code.match(/\/\/\s*Key:\s*(\S+)/);
  return match ? match[1] : "C";
}

/**
 * Extract the mini-notation string and .fast(N) modifier from inside a note()/s() call.
 * Handles both `note("pattern")` and `note("pattern".fast(2))`.
 */
function extractNoteCallContent(code: string, openParenIdx: number): { miniSrc: string; fastFactor: number } | null {
  const closeIdx = findMatchingParen(code, openParenIdx);
  if (closeIdx === -1) return null;

  const inner = code.slice(openParenIdx + 1, closeIdx);
  // Extract the quoted string
  const quoteMatch = inner.match(/"([^"]*)"/);
  if (!quoteMatch) return null;

  const miniSrc = quoteMatch[1];
  // Look for .fast(N) or .slow(N) after the quoted string inside note()/s()
  let fastFactor = 1;
  const afterQuote = inner.slice(quoteMatch.index! + quoteMatch[0].length);
  const fastMatch = afterQuote.match(/\.fast\(\s*([\d.]+)\s*\)/);
  if (fastMatch) fastFactor = parseFloat(fastMatch[1]) || 1;
  const slowMatch = afterQuote.match(/\.slow\(\s*([\d.]+)\s*\)/);
  if (slowMatch) fastFactor = 1 / (parseFloat(slowMatch[1]) || 1);

  return { miniSrc, fastFactor };
}

function parseVoiceDecls(code: string): VoiceDecl[] {
  const decls: VoiceDecl[] = [];
  // Match `let varName = note(` or `let varName = s(` or `let varName = n(` — then use balanced-paren scanning
  const re = /let\s+(\w+)\s*=\s*(note|s|n)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    const varName = m[1];
    const type = (m[2] === "n" ? "note" : m[2]) as "note" | "s";
    if (varName === "silence") continue;

    const openParenIdx = m.index + m[0].length - 1;
    const content = extractNoteCallContent(code, openParenIdx);
    if (!content) continue;

    decls.push({ varName, type, miniSrc: content.miniSrc, fastFactor: content.fastFactor, scale: null });
  }

  // Second pass: comma-separated let continuations
  // e.g. `let a = note("...").chain(),\n    b = note("...").chain(),\n    c = s("...")`
  const commaRe = /,\s*(\w+)\s*=\s*(note|s)\s*\(/g;
  while ((m = commaRe.exec(code)) !== null) {
    const varName = m[1];
    const type = (m[2] === "n" ? "note" : m[2]) as "note" | "s";
    if (decls.some((d) => d.varName === varName)) continue;

    const openParenIdx = m.index + m[0].length - 1;
    const content = extractNoteCallContent(code, openParenIdx);
    if (!content) continue;

    decls.push({ varName, type, miniSrc: content.miniSrc, fastFactor: content.fastFactor, scale: null });
  }

  return decls;
}

/**
 * Parse `let v1 = cat(first, second)` declarations.
 * cat() concatenates patterns sequentially — we resolve the referenced voice
 * decls and create a new voice decl with an <alternate> mini-notation that
 * cycles through each pattern per cycle.
 */
function parseCatDecls(code: string, voiceDecls: VoiceDecl[], warnings: Warning[]): VoiceDecl[] {
  const declMap = new Map<string, VoiceDecl>();
  for (const v of voiceDecls) declMap.set(v.varName, v);

  const catDecls: VoiceDecl[] = [];
  const re = /let\s+(\w+)\s*=\s*cat\s*\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    const [, varName, argsStr] = m;
    const refNames = argsStr.split(",").map((s) => s.trim()).filter(Boolean);
    const resolvedParts: string[] = [];
    let type: "note" | "s" = "note";

    for (const ref of refNames) {
      const decl = declMap.get(ref);
      if (decl) {
        resolvedParts.push(decl.miniSrc);
        if (decl.type === "s") type = "s";
      } else {
        warnings.push({ message: `cat() references '${ref}' which was not found — skipped` });
      }
    }

    if (resolvedParts.length > 0) {
      // Wrap each cat member in [...] so alternate treats each as one grouped choice.
      // <[pattern1] [pattern2]> → cycle 0 plays all of pattern1, cycle 1 plays all of pattern2.
      // Without brackets, each space-separated token would be a separate choice.
      const wrapped = resolvedParts.map((p) => `[${p}]`);
      const miniSrc = `<${wrapped.join(" ")}>`;
      catDecls.push({ varName, type, miniSrc, fastFactor: 1, scale: null });
    }
  }
  return catDecls;
}

/** Find matching ']' for '[' at openIdx, respecting nesting. */
function findMatchingBracket(code: string, openIdx: number): number {
  let depth = 1;
  for (let i = openIdx + 1; i < code.length; i++) {
    if (code[i] === "[") depth++;
    else if (code[i] === "]") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Find the matching closing paren, respecting nesting. Returns index of ')'. */
function findMatchingParen(code: string, openIdx: number): number {
  let depth = 1;
  for (let i = openIdx + 1; i < code.length; i++) {
    if (code[i] === "(") depth++;
    else if (code[i] === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Parse a single arrange entry body (the part after the cycle count). */
function parseArrangeEntryExpr(expr: string): { patternVar: string | null; stackVars: string[]; slowFactor: number } {
  expr = expr.trim();
  let slowFactor = 1;
  const slowMatch = expr.match(/\.slow\(\s*([\d.]+)\s*\)$/);
  if (slowMatch) {
    slowFactor = parseFloat(slowMatch[1]);
    expr = expr.slice(0, slowMatch.index).trim();
  }

  // stack(a, b, c) — extract variable names
  const stackMatch = expr.match(/^stack\s*\(([\s\S]*)\)$/);
  if (stackMatch) {
    const vars = stackMatch[1].split(",").map((s) => s.trim()).filter(Boolean);
    return { patternVar: null, stackVars: vars, slowFactor };
  }

  // Simple variable name or silence
  const varName = expr.replace(/[^a-zA-Z0-9_]/g, "");
  if (varName === "silence" || !varName) {
    return { patternVar: null, stackVars: [], slowFactor };
  }
  return { patternVar: varName, stackVars: [], slowFactor };
}

function parseArrangeDecls(joined: string, warnings: Warning[]): ArrangeDecl[] {
  const decls: ArrangeDecl[] = [];
  // Find arrange declarations: both `let x = arrange(...)` and bare `arrange(...)`
  const headerRe = /(?:let\s+(\w+)\s*=\s*)?arrange\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = headerRe.exec(joined)) !== null) {
    const varName = m[1] ?? "_arrangement";
    const openIdx = m.index + m[0].length - 1; // index of '('
    const closeIdx = findMatchingParen(joined, openIdx);
    if (closeIdx === -1) continue;

    const arrangeBody = joined.slice(openIdx + 1, closeIdx);
    // Grab the chain after the closing paren: .s("...").gain(N).pan(N)
    const afterClose = joined.slice(closeIdx + 1);
    const chainMatch = afterClose.match(/^((?:\s*\.[a-zA-Z_]+\([^)]*\))*)/);
    const chainStr = chainMatch ? chainMatch[1] : "";

    // Parse arrange entries: [N, expr] where expr can be varName, varName.slow(N), stack(...), or silence
    const entries: ArrangeEntry[] = [];
    // Use balanced bracket scanning for entries
    let i = 0;
    while (i < arrangeBody.length) {
      if (arrangeBody[i] === "[") {
        const closeB = findMatchingBracket(arrangeBody, i);
        if (closeB === -1) break;
        const entryContent = arrangeBody.slice(i + 1, closeB);
        // Split on first comma to get [cycles, expression]
        const commaIdx = entryContent.indexOf(",");
        if (commaIdx !== -1) {
          const cycles = parseFloat(entryContent.slice(0, commaIdx).trim());
          const expr = entryContent.slice(commaIdx + 1).trim();
          if (!isNaN(cycles)) {
            const parsed = parseArrangeEntryExpr(expr);
            entries.push({ cycles, ...parsed });
          }
        }
        i = closeB + 1;
      } else {
        i++;
      }
    }

    // Parse chain: .s("gm_piano").gain(0.8).pan(0.3) — also .sound() alias
    let soundName: string | null = null;
    let gain = 1.0;
    let pan = 0.5;

    const sMatch = chainStr.match(/\.s\(\s*"([^"]+)"\s*\)/);
    if (sMatch) soundName = sMatch[1];

    const soundMatch = chainStr.match(/\.sound\(\s*"([^"]+)"\s*\)/);
    if (soundMatch && !soundName) soundName = soundMatch[1];

    const gainMatch = chainStr.match(/\.gain\(\s*([\d.]+)\s*\)/);
    if (gainMatch) gain = parseFloat(gainMatch[1]);

    const panMatch = chainStr.match(/\.pan\(\s*([\d.]+)\s*\)/);
    if (panMatch) pan = parseFloat(panMatch[1]);

    // Detect warned transforms in the chain
    for (const t of WARNED_TRANSFORMS) {
      const tRe = new RegExp(`\\.${t}\\s*\\(`);
      if (tRe.test(chainStr)) {
        warnings.push({ message: `Skipped .${t}() on '${varName}' — not representable in MusicXML` });
      }
    }

    decls.push({ varName, entries, soundName, gain, pan });
  }
  return decls;
}

/**
 * Parse inline `$: note("...")` and `$: s("...")` patterns (common hand-written Strudel).
 * These are standalone voices not wrapped in `let` declarations or `arrange()`.
 * Returns voice decls and arrange decls synthesized from the inline patterns.
 */
function parseInlineVoices(
  joined: string,
  warnings: Warning[],
): { voiceDecls: VoiceDecl[]; arrangeDecls: ArrangeDecl[] } {
  const voiceDecls: VoiceDecl[] = [];
  const arrangeDecls: ArrangeDecl[] = [];

  // Find `$: note(` or `$: s(` or `$: n(` — then use balanced-paren scanning
  const re = /\$:\s*(note|s|n)\s*\(/g;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = re.exec(joined)) !== null) {
    const type = (m[1] === "n" ? "note" : m[1]) as "note" | "s";
    const openParenIdx = m.index + m[0].length - 1;
    const content = extractNoteCallContent(joined, openParenIdx);
    if (!content) continue;

    const closeParenIdx = findMatchingParen(joined, openParenIdx);
    if (closeParenIdx === -1) continue;

    idx++;
    const varName = `_inline_${type}_${idx}`;

    // Grab the chain after the note()/s() call
    const afterCall = joined.slice(closeParenIdx + 1);
    const chainMatch = afterCall.match(/^((?:\s*\.[a-zA-Z_]+\([^)]*\))*)/);
    const chainStr = chainMatch ? chainMatch[1] : "";

    // Apply .fast(N) / .slow(N) from chain to fastFactor
    let fastFactor = content.fastFactor;
    fastFactor *= extractChainSpeedFactor(chainStr);

    // Extract .scale("root:mode") for n() patterns
    let scale: string | null = null;
    const scaleMatch = chainStr.match(/\.scale\(\s*"([^"]+)"\s*\)/);
    if (scaleMatch) scale = scaleMatch[1];

    voiceDecls.push({ varName, type, miniSrc: content.miniSrc, fastFactor, scale });

    // Parse chain for sound, gain, pan (also support .sound() alias)
    let soundName: string | null = null;
    let gain = 1.0;
    let pan = 0.5;

    const sMatch = chainStr.match(/\.s\(\s*"([^"]+)"\s*\)/);
    if (sMatch) soundName = sMatch[1];

    const soundMatch = chainStr.match(/\.sound\(\s*"([^"]+)"\s*\)/);
    if (soundMatch && !soundName) soundName = soundMatch[1];

    const bankMatch = chainStr.match(/\.bank\(\s*"([^"]+)"\s*\)/);
    if (bankMatch && !soundName) soundName = bankMatch[1];

    const gainMatch = chainStr.match(/\.gain\(\s*([\d.]+)\s*\)/);
    if (gainMatch) gain = parseFloat(gainMatch[1]);

    const panMatch = chainStr.match(/\.pan\(\s*([\d.]+)\s*\)/);
    if (panMatch) pan = parseFloat(panMatch[1]);

    // Warn about unsupported transforms in the chain
    for (const t of WARNED_TRANSFORMS) {
      const tRe = new RegExp(`\\.${t}\\s*\\(`);
      if (tRe.test(chainStr)) {
        if (!warnings.some((w) => w.message.includes(`.${t}()`))) {
          warnings.push({ message: `Skipped .${t}() — not representable in MusicXML` });
        }
      }
    }

    // Synthesize a single-cycle arrange entry
    arrangeDecls.push({
      varName,
      entries: [{ cycles: 1, patternVar: varName, stackVars: [], slowFactor: 1 }],
      soundName,
      gain,
      pan,
    });
  }

  return { voiceDecls, arrangeDecls };
}

/**
 * Parse bare `note("...")` or `s("...")` at line start (no $: or let prefix).
 * Common in simple Strudel one-liners like `note("c3")` or `s("bd sd")`.
 */
function parseBarePatterns(
  joined: string,
  existingVoiceDecls: VoiceDecl[],
  _warnings: Warning[],
): { voiceDecls: VoiceDecl[]; arrangeDecls: ArrangeDecl[] } {
  const voiceDecls: VoiceDecl[] = [];
  const arrangeDecls: ArrangeDecl[] = [];

  // Match note( or s( at the start of a line (not preceded by let, $:, or =)
  const re = /(?:^|\n)\s*(note|s|n)\s*\(/g;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = re.exec(joined)) !== null) {
    // Skip if this is inside a let declaration or $: (already handled)
    const before = joined.slice(Math.max(0, m.index - 30), m.index + 1);
    if (/let\s+\w+\s*=\s*$/.test(before)) continue;
    if (/\$:\s*$/.test(before)) continue;
    if (/=\s*$/.test(before)) continue;
    // Skip if inside a function argument (preceded by comma or opening paren)
    if (/[,(]\s*$/.test(before)) continue;

    const type = (m[1] === "n" ? "note" : m[1]) as "note" | "s";
    const openParenIdx = m.index + m[0].length - 1;
    const content = extractNoteCallContent(joined, openParenIdx);
    if (!content) continue;

    // Check if this pattern was already captured by another parser
    if (existingVoiceDecls.some((v) => v.miniSrc === content.miniSrc)) continue;

    const closeParenIdx = findMatchingParen(joined, openParenIdx);
    if (closeParenIdx === -1) continue;

    idx++;
    const varName = `_bare_${type}_${idx}`;

    // Grab the chain after the call
    const afterCall = joined.slice(closeParenIdx + 1);
    const chainMatch = afterCall.match(/^((?:\s*\.[a-zA-Z_]+\([^)]*\))*)/);
    const chainStr = chainMatch ? chainMatch[1] : "";

    // Apply .fast(N) / .slow(N) from chain
    let fastFactor = content.fastFactor;
    fastFactor *= extractChainSpeedFactor(chainStr);

    let scale: string | null = null;
    const scaleMatch = chainStr.match(/\.scale\(\s*"([^"]+)"\s*\)/);
    if (scaleMatch) scale = scaleMatch[1];

    voiceDecls.push({ varName, type, miniSrc: content.miniSrc, fastFactor, scale });

    // Parse chain for sound, gain, pan
    let soundName: string | null = null;
    let gain = 1.0;
    let pan = 0.5;

    const sMatch = chainStr.match(/\.s\(\s*"([^"]+)"\s*\)/);
    if (sMatch) soundName = sMatch[1];
    const soundMatch = chainStr.match(/\.sound\(\s*"([^"]+)"\s*\)/);
    if (soundMatch && !soundName) soundName = soundMatch[1];
    const bankMatch = chainStr.match(/\.bank\(\s*"([^"]+)"\s*\)/);
    if (bankMatch && !soundName) soundName = bankMatch[1];

    const gainMatch = chainStr.match(/\.gain\(\s*([\d.]+)\s*\)/);
    if (gainMatch) gain = parseFloat(gainMatch[1]);
    const panMatch = chainStr.match(/\.pan\(\s*([\d.]+)\s*\)/);
    if (panMatch) pan = parseFloat(panMatch[1]);

    arrangeDecls.push({
      varName,
      entries: [{ cycles: 1, patternVar: varName, stackVars: [], slowFactor: 1 }],
      soundName,
      gain,
      pan,
    });
  }

  return { voiceDecls, arrangeDecls };
}

function parseStackVars(code: string): string[] {
  // $: stack(Piano, Drums, ...)
  const stackMatch = code.match(/\$:\s*stack\s*\(([\s\S]*?)\)/);
  if (stackMatch) {
    return stackMatch[1]
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith(".") && !s.startsWith("_"));
  }

  // $: SingleVar
  const singleMatch = code.match(/\$:\s*(\w+)/);
  if (singleMatch) {
    return [singleMatch[1]];
  }

  // Bare stack(a, b, c) without $: (at line start)
  const bareStackMatch = code.match(/(?:^|\n)\s*stack\s*\(([\s\S]*?)\)/);
  if (bareStackMatch) {
    return bareStackMatch[1]
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith(".") && !s.startsWith("_"));
  }

  return [];
}

function detectTransformWarnings(code: string, warnings: Warning[]): void {
  // Detect standalone transforms not already caught in arrange chains
  for (const t of WARNED_TRANSFORMS) {
    const re = new RegExp(`\\.${t}\\s*\\(`, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(code)) !== null) {
      // Only warn if not already inside an arrange chain (crude dedup by checking context)
      const lineStart = code.lastIndexOf("\n", m.index) + 1;
      const line = code.slice(lineStart, code.indexOf("\n", m.index));
      if (!line.includes("arrange") && !warnings.some((w) => w.message.includes(`.${t}()`))) {
        warnings.push({ message: `Skipped .${t}() — not representable in MusicXML` });
        break; // one warning per transform type
      }
    }
  }
}

/** Detect voice declarations that don't use note()/s() but use other patterns. */
function detectUnsupportedDecls(code: string, voiceDecls: VoiceDecl[], arrangeDecls: ArrangeDecl[], warnings: Warning[]): void {
  const knownVars = new Set<string>();
  for (const v of voiceDecls) knownVars.add(v.varName);
  for (const a of arrangeDecls) knownVars.add(a.varName);
  knownVars.add("silence");

  // Find let declarations that aren't recognized
  const letRe = /let\s+(\w+)\s*=/g;
  let m: RegExpExecArray | null;
  while ((m = letRe.exec(code)) !== null) {
    const varName = m[1];
    if (!knownVars.has(varName)) {
      warnings.push({ message: `Variable '${varName}' uses unsupported pattern — skipped` });
    }
  }
}

/** Parse Strudel JS code into a structured document. */
export function parseStrudel(code: string): StrudelDocument {
  const warnings: Warning[] = [];
  const joined = joinContinuations(code);

  const { bpm, beatsPerBar, beatType } = parseTempo(joined);
  const keyName = parseKeyName(code);
  const voiceDecls = parseVoiceDecls(joined);
  const arrangeDecls = parseArrangeDecls(joined, warnings);
  const stackVars = parseStackVars(joined);

  // Parse cat() declarations: let v1 = cat(first, second) → alternating voice
  const catDecls = parseCatDecls(joined, voiceDecls, warnings);
  voiceDecls.push(...catDecls);

  // Parse inline $: note("...") / $: s("...") patterns (hand-written Strudel)
  const inline = parseInlineVoices(joined, warnings);
  voiceDecls.push(...inline.voiceDecls);
  arrangeDecls.push(...inline.arrangeDecls);

  // Parse bare note("...")/s("...") at line start (no $: or let)
  const bare = parseBarePatterns(joined, voiceDecls, warnings);
  voiceDecls.push(...bare.voiceDecls);
  arrangeDecls.push(...bare.arrangeDecls);

  detectTransformWarnings(code, warnings);
  detectUnsupportedDecls(joined, voiceDecls, arrangeDecls, warnings);

  return {
    bpm,
    beatsPerBar,
    beatType,
    keyName,
    voiceDecls,
    arrangeDecls,
    stackVars,
    warnings,
  };
}
