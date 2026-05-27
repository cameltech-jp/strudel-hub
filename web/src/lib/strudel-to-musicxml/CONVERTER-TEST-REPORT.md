# Strudel-to-MusicXML Converter Test Report

Tested against all 59 sessions in the database (26 unique codes).
Deep note-level analysis performed on each session.

## Summary

| Result | Count | Description |
|--------|-------|-------------|
| PASS | 14 | Fully correct conversion |
| MINOR | 6 | Converted but with minor issues (lost effects, non-GM samples) |
| MAJOR | 3 | Converted but with wrong musical content |
| FAIL | 3 | No output / empty MusicXML |
| **Total** | **26** | |

## Detailed Results

### PASS — 14 sessions

Fully correct: all parts, notes, durations, and tempo verified.

| Session | Name | Parts | Measures | BPM | Notes |
|---------|------|-------|----------|-----|-------|
| 7edb96c4 | Wake Me Up - Avicii | 2 | 124 | 124 | MusicXML round-trip, all 66 patterns + .slow() entries correct |
| bc3efead | Wake Me Up | 2 | 124 | 124 | Same piece, different version |
| 36424ef0 | Hey Brother - Avicii | 2 | 46 | 120 | MusicXML round-trip, correct |
| 432bc0ac | Session 432bc0ac | 5 | 4 | 140 | MusicXML re-import test, drums + alternates correct |
| 8fff79f4 | Complex TR909 Groove | 5 | 16 | 40 | cat(), stack()-in-arrange, .fast(2) all handled |
| 0194f644 | 夜に駆ける Trance Remix | 9 | 16 | 140 | 9 parts including .fast(2) synths, bare arrange |
| 650fe7f9 | Notify Test v5 | 4 | 4 | 100 | Inline $: patterns correct |
| 76873bcf | Session 76873bcf | 4 | 4 | 120 | Simple inline patterns |
| 56f5c682 | Session 56f5c682 | 4 | 4 | 120 | Simple inline patterns |
| 8954f34c | Welcome Demo 123123 | 4 | 4 | 120 | Simple inline patterns |
| a0e75e22 | Welcome Demo (tweaked) | 4 | 4 | 120 | bd*3 variant, correct |
| cca2eb19 | Session cca2eb19 | 6 | 6 | 100 | 6 parts with oh*4, comma layers |
| 390a9afe | Acid Bass TR808 | 4 | 4 | 130 | .lpf(signal) correctly ignored (not .slow on chain) |
| b7e5c921 | Chill Lo-fi Beat | 6 | 4 | 130 | 6 parts, comma layers, chords correct |

### MINOR — 6 sessions (converted, but with limitations)

#### Non-GM samples become silent (3 sessions)

| Session | Name | Issue |
|---------|------|-------|
| 247621f0 | Session 247621f0 | `s("shaker*16")` → "shaker" not in GM_DRUM_MAP → all-rest part |
| 1a6a5ca2 | Dark Minor Buildup (4) | `s("speech[3|5|7|9|11]")` and `s("white")` → non-GM samples → 2 all-rest parts. Also 9 bare `s()` patterns inside arrange/stack args not captured (tabla, crow, hh, oh, cp, rim, tech, psr, sh) |
| e7a60a1c | Dark Minor Buildup (3) | Same as above (nearly identical code) |

#### `.slow(N)` on method chain not applied (2 sessions)

| Session | Name | Issue |
|---------|------|-------|
| a0d2e633 | TR909 Jam (14) | `$: note("<chords>").s("triangle").slow(2)` — the `.slow(2)` on the chain doubles pattern duration, but converter ignores it. Chord duration is 4.0 beats (should be 2.0 with .slow(2)). **Affects all 10 TR909 Jam duplicates.** |
| 6db1dee8 | Welcome Demo (13) | No .slow() issue, but instrument name not captured for `$: note("...").s("sawtooth")` → exports as gm_piano. **Affects all 8 Welcome Demo duplicates.** |

#### `.sound()` alias not recognized (1 session)

| Session | Name | Issue |
|---------|------|-------|
| 3e3e52df | Session 3e3e52df | Uses `.sound("piano")` instead of `.s("piano")`. Also uses comma-separated `let` declarations and bare `stack()`. Only 1 of 4 voices captured. |

### MAJOR — 3 sessions (wrong musical content)

These convert but produce incorrect or incomplete music:

| Session | Name | Issue | Impact |
|---------|------|-------|--------|
| a0d2e633 | TR909 Jam (×10 duplicates) | `.slow(2)` on chain ignored | Triangle chords play 2× too fast (4 beats/chord instead of 8) |
| 1a6a5ca2 | Dark Minor Buildup (4) | 9 bare `s()` inside arrange args | Missing most percussion (tabla, crows, hi-hat, clap, rimshot, etc.) |
| e7a60a1c | Dark Minor Buildup (3) | Same as above | Same |

### FAIL — 3 sessions (no output)

| Session | Name | Code | Root Cause |
|---------|------|------|------------|
| 9d2c53f1 | TR909 Basic Pattern | `s("bd sd hh cp").bank("RolandTR909")` | Bare `s()` without `$:` or `let` |
| 38605cc3 | Basic Kick Snare | `s("bd sd")` | Bare `s()` |
| ed7c8ad0 | Single Note Test | `note("c3")` | Bare `note()` |

Additional bare-pattern failures (not counted separately as they're trivially broken):
- `c992b297` Save Test: `s("test save")` — also a non-existent sample name
- `40c550c8` Simple Piano Arpeggio: `note("c4 e4 g4 g3").sound("piano").slow(2)` — bare note + .sound() alias + .slow() chain

---

## Fixable Issues (ordered by impact)

### 1. `.slow(N)` / `.fast(N)` on method chain — HIGH
**Affects:** TR909 Jam (10 sessions), Dark Minor Buildup patterns
**Fix:** In `parseInlineVoices` and `parseVoiceDecls`, extract `.slow(N)` from the chain string and set `fastFactor = 1/N`. Same for `.fast(N)` on chain.
**Also:** In `extractNoteCallContent`, check for `.slow(N)` inside `note()` (not just `.fast(N)`).
**Complexity:** Low

### 2. Bare `note()`/`s()` without `$:` or `let` — HIGH
**Affects:** 5 sessions produce 0 output
**Fix:** Add a fallback parser that detects top-level `note(` or `s(` at the start of a line, not preceded by `let` or `$:`.
**Complexity:** Low

### 3. `.sound()` alias — MEDIUM
**Affects:** 3 sessions (instrument assignment lost)
**Fix:** In chain parsing, also match `.sound("...")` as equivalent to `.s("...")`.
**Complexity:** Trivial

### 4. Comma-separated `let` declarations — MEDIUM
**Affects:** 1 session (3e3e52df)
**Fix:** After matching `let x = note("...")`, scan for `,\s*(\w+)\s*=\s*(note|s)\(` continuation patterns.
**Complexity:** Medium

### 5. Bare `stack()` without `$:` — LOW
**Affects:** 1 session (3e3e52df)
**Fix:** Match `stack(` at line start, same as bare `arrange()`.
**Complexity:** Low

### 6. Non-GM sample names → silent parts — INFO
**Affects:** 3 sessions (shaker, speech, white)
**Fix:** Not fixable (MusicXML limitation). Could add a warning when samples can't be mapped.
**Complexity:** N/A

### 7. Bare `s()` inside arrange/stack arguments — LOW
**Affects:** Dark Minor Buildup (complex percussion)
**Fix:** Would require parsing arbitrary function arguments. Very complex, low priority.
**Complexity:** High

---

## Known Limitations (inherent to MusicXML)

These cannot be fixed — MusicXML is a notation format, not a sound design format:

1. **Effects lost** — `.delay()`, `.lpf()`, `.hpf()`, `.room()`, `.reverb()`, `.distort()` have no MusicXML equivalent
2. **Sample banks lost** — `.bank("RolandTR909")` → exports as GM percussion
3. **Synth engines lost** — `.s("sawtooth")`, `.s("sine")`, `.s("supersaw")` → export as gm_piano
4. **Pattern transforms lost** — `.degradeBy()`, `.struct()`, `.rib()`, `.clip()`, `.legato()` not representable
5. **Gain patterns lost** — `.gain("0.1 0.03 0.07 0.03")` (pattern string) not representable
6. **Signal parameters lost** — `.lpf(sine.slow(4).range(400, 1200))` uses continuous signals
7. **Non-GM samples silent** — shaker, speech, white, tabla, crow etc. have no MIDI equivalent
