import { useMemo, useRef, useCallback, useEffect } from "react";

interface DiffLine {
  type: "unchanged" | "added" | "removed";
  text: string;
}

/**
 * Simple Myers-like diff: computes the longest common subsequence of lines,
 * then marks lines as added, removed, or unchanged.
 */
function computeDiff(oldText: string, newText: string): DiffLine[] {
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");

  // Build LCS table
  const m = oldLines.length;
  const n = newLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(n + 1).fill(0),
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to produce diff
  const result: DiffLine[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      result.push({ type: "unchanged", text: oldLines[i - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      result.push({ type: "added", text: newLines[j - 1] });
      j--;
    } else {
      result.push({ type: "removed", text: oldLines[i - 1] });
      i--;
    }
  }

  return result.reverse();
}

/**
 * Compute inline character-level highlights between two strings.
 * Returns segments with a `highlight` flag for the changed parts.
 */
interface InlineSegment {
  text: string;
  highlight: boolean;
}

function computeInlineHighlights(
  oldStr: string,
  newStr: string,
): { oldSegments: InlineSegment[]; newSegments: InlineSegment[] } {
  // Find common prefix
  let prefix = 0;
  while (
    prefix < oldStr.length &&
    prefix < newStr.length &&
    oldStr[prefix] === newStr[prefix]
  ) {
    prefix++;
  }

  // Find common suffix (don't overlap with prefix)
  let suffix = 0;
  while (
    suffix < oldStr.length - prefix &&
    suffix < newStr.length - prefix &&
    oldStr[oldStr.length - 1 - suffix] === newStr[newStr.length - 1 - suffix]
  ) {
    suffix++;
  }

  const oldMiddle = oldStr.slice(prefix, oldStr.length - suffix);
  const newMiddle = newStr.slice(prefix, newStr.length - suffix);
  const common = oldStr.slice(0, prefix);
  const tail = oldStr.slice(oldStr.length - suffix);

  const oldSegments: InlineSegment[] = [];
  const newSegments: InlineSegment[] = [];

  if (common) {
    oldSegments.push({ text: common, highlight: false });
    newSegments.push({ text: common, highlight: false });
  }
  if (oldMiddle || newMiddle) {
    oldSegments.push({ text: oldMiddle, highlight: true });
    newSegments.push({ text: newMiddle, highlight: true });
  }
  if (tail) {
    oldSegments.push({ text: tail, highlight: false });
    newSegments.push({ text: tail, highlight: false });
  }

  return { oldSegments, newSegments };
}

interface DiffViewerProps {
  oldCode: string;
  newCode: string;
  editable?: boolean;
  onCodeChange?: (code: string) => void;
}

type RowEntry = {
  num: number | null;
  text: string;
  type: DiffLine["type"];
  // For paired modified lines: inline highlighted segments
  segments?: InlineSegment[];
};

function computePairedDiff(oldCode: string, newCode: string) {
  const diff = computeDiff(oldCode, newCode);

  const left: RowEntry[] = [];
  const right: RowEntry[] = [];

  let oldNum = 0;
  let newNum = 0;
  let i = 0;
  while (i < diff.length) {
    if (diff[i].type === "unchanged") {
      oldNum++;
      newNum++;
      left.push({ num: oldNum, text: diff[i].text, type: "unchanged" });
      right.push({ num: newNum, text: diff[i].text, type: "unchanged" });
      i++;
    } else {
      const removed: string[] = [];
      const added: string[] = [];
      while (i < diff.length && diff[i].type === "removed") {
        removed.push(diff[i].text);
        i++;
      }
      while (i < diff.length && diff[i].type === "added") {
        added.push(diff[i].text);
        i++;
      }
      const maxLen = Math.max(removed.length, added.length);
      for (let k = 0; k < maxLen; k++) {
        const hasOld = k < removed.length;
        const hasNew = k < added.length;

        if (hasOld && hasNew) {
          const { oldSegments, newSegments } = computeInlineHighlights(
            removed[k],
            added[k],
          );
          oldNum++;
          newNum++;
          left.push({
            num: oldNum,
            text: removed[k],
            type: "removed",
            segments: oldSegments,
          });
          right.push({
            num: newNum,
            text: added[k],
            type: "added",
            segments: newSegments,
          });
        } else if (hasOld) {
          oldNum++;
          left.push({ num: oldNum, text: removed[k], type: "removed" });
          right.push({ num: null, text: "", type: "removed" });
        } else {
          newNum++;
          left.push({ num: null, text: "", type: "added" });
          right.push({ num: newNum, text: added[k], type: "added" });
        }
      }
    }
  }

  return { leftLines: left, rightLines: right };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Get the cursor's character offset within an element's text content. */
function getCursorOffset(element: HTMLElement): number {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return -1;
  const range = sel.getRangeAt(0);
  const pre = document.createRange();
  pre.selectNodeContents(element);
  pre.setEnd(range.startContainer, range.startOffset);
  return pre.toString().length;
}

/** Set the cursor at a character offset within an element (walks text nodes). */
function setCursorAtOffset(element: HTMLElement, offset: number) {
  const sel = window.getSelection();
  if (!sel) return;
  let remaining = offset;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let node: Text | null;
  while ((node = walker.nextNode() as Text | null)) {
    if (remaining <= node.length) {
      sel.collapse(node, remaining);
      return;
    }
    remaining -= node.length;
  }
  sel.collapse(element, element.childNodes.length);
}

const BG_ADDED = "oklch(0.723 0.219 149 / 8%)";
const BG_REMOVED = "oklch(0.704 0.191 22 / 8%)";
const BG_REMOVED_FADED = "oklch(0.704 0.191 22 / 4%)";
const COLOR_ADDED = "oklch(0.85 0.14 149)";
const COLOR_REMOVED = "oklch(0.85 0.12 22)";
const COLOR_DEFAULT = "oklch(0.93 0.01 280 / 70%)";

export function DiffViewer({ oldCode, newCode, editable, onCodeChange }: DiffViewerProps) {
  const rightPreRef = useRef<HTMLPreElement>(null);
  const leftPreRef = useRef<HTMLPreElement>(null);
  const leftScrollRef = useRef<HTMLDivElement>(null);
  const rightScrollRef = useRef<HTMLDivElement>(null);
  const scrollingRef = useRef<"left" | "right" | null>(null);

  // Sync vertical scroll between left and right panels
  const handleLeftScroll = useCallback(() => {
    if (scrollingRef.current === "right") return;
    scrollingRef.current = "left";
    if (leftScrollRef.current && rightScrollRef.current) {
      rightScrollRef.current.scrollTop = leftScrollRef.current.scrollTop;
    }
    requestAnimationFrame(() => { scrollingRef.current = null; });
  }, []);
  const handleRightScroll = useCallback(() => {
    if (scrollingRef.current === "left") return;
    scrollingRef.current = "right";
    if (leftScrollRef.current && rightScrollRef.current) {
      leftScrollRef.current.scrollTop = rightScrollRef.current.scrollTop;
    }
    requestAnimationFrame(() => { scrollingRef.current = null; });
  }, []);
  // Paired left-side text for each row (null = left is a placeholder)
  const leftTextsRef = useRef<(string | null)[]>([]);

  const { leftLines, rightLines } = useMemo(
    () => computePairedDiff(oldCode, newCode),
    [oldCode, newCode],
  );

  // --- Editable: build HTML and inject imperatively (both sides) ---

  // Build HTML for the left side (read-only, uses inline styles for dynamic updates)
  const buildLeftHtml = useCallback((lines: RowEntry[]) => {
    return lines.map((line) => {
      const isRemoved = line.type === "removed";
      const isAddedPlaceholder = line.type === "added";
      const bg = isRemoved ? BG_REMOVED : isAddedPlaceholder ? "oklch(0.723 0.219 149 / 4%)" : "";
      const color = isRemoved ? COLOR_REMOVED : COLOR_DEFAULT;
      const markerClass =
        isRemoved
          ? "text-[oklch(0.704_0.191_22)] font-bold"
          : "text-white/15";
      const markerChar = isRemoved ? "-" : " ";
      const numStr = line.num != null ? String(line.num) : "";

      let contentHtml: string;
      if (line.segments) {
        contentHtml = line.segments.map((seg) => {
          if (seg.highlight) {
            return `<span style="background:oklch(0.704 0.191 22 / 25%);border-radius:2px;padding:0 1px">${escapeHtml(seg.text)}</span>`;
          }
          return escapeHtml(seg.text);
        }).join("");
      } else {
        contentHtml = escapeHtml(line.text);
      }

      return `<div class="flex" style="background:${bg};color:${color}">`
        + `<span class="w-8 shrink-0 text-right pr-2 text-[11px] text-white/20 select-none" style="line-height:calc(13px * 1.6)">${numStr}</span>`
        + `<span class="w-4 shrink-0 text-center select-none ${markerClass}" style="line-height:calc(13px * 1.6)">${markerChar}</span>`
        + `<span class="flex-1 pr-3 whitespace-pre">${contentHtml}</span>`
        + `</div>`;
    }).join("");
  }, []);

  // Build HTML for the right side (uses inline styles for dynamic updates)
  const buildRightHtml = useCallback((rLines: RowEntry[], lLines: RowEntry[]) => {
    return rLines.map((line, i) => {
      const isAdded = line.type === "added";
      const isRemovedPlaceholder = line.type === "removed";
      const bg = isAdded ? BG_ADDED : isRemovedPlaceholder ? BG_REMOVED_FADED : "";
      const color = isAdded ? COLOR_ADDED : COLOR_DEFAULT;
      const markerClass =
        isAdded
          ? "text-[oklch(0.723_0.219_149)] font-bold"
          : "text-white/15";
      const markerChar = isAdded ? "+" : " ";
      const numStr = line.num != null ? String(line.num) : "";
      const isPlaceholder = line.num === null;
      const leftIsPlaceholder = lLines[i]?.num === null;

      let contentHtml: string;
      if (line.segments) {
        contentHtml = line.segments.map((seg) => {
          if (seg.highlight) {
            return `<span class="bg-[oklch(0.723_0.219_149_/_25%)] rounded-sm px-[1px]">${escapeHtml(seg.text)}</span>`;
          }
          return escapeHtml(seg.text);
        }).join("");
      } else {
        contentHtml = escapeHtml(line.text);
      }

      return `<div class="flex" style="background:${bg};color:${color}" data-placeholder="${isPlaceholder ? "1" : ""}" data-left-placeholder="${leftIsPlaceholder ? "1" : ""}"${isPlaceholder ? ' contenteditable="false"' : ""}>`
        + `<span class="w-8 shrink-0 text-right pr-2 text-[11px] text-white/20 select-none" contenteditable="false" style="line-height:calc(13px * 1.6)">${numStr}</span>`
        + `<span class="w-4 shrink-0 text-center select-none ${markerClass}" contenteditable="false" style="line-height:calc(13px * 1.6)">${markerChar}</span>`
        + `<span class="flex-1 pr-3 whitespace-pre outline-none">${contentHtml}</span>`
        + `</div>`;
    }).join("");
  }, []);

  // Inject HTML for both sides on mount and when newCode changes (new draft)
  useEffect(() => {
    if (!editable) return;
    leftTextsRef.current = leftLines.map(l => l.num !== null ? l.text : null);
    if (leftPreRef.current) {
      leftPreRef.current.innerHTML = buildLeftHtml(leftLines);
    }
    if (rightPreRef.current) {
      rightPreRef.current.innerHTML = buildRightHtml(rightLines, leftLines);
    }
  }, [editable, rightLines, leftLines, buildRightHtml, buildLeftHtml]);

  // Read code from contentEditable elements (handles both structured rows
  // and bare divs/text nodes created by browser on Enter/paste)
  const readCodeFromDom = useCallback(() => {
    if (!rightPreRef.current) return "";
    const children = rightPreRef.current.childNodes;
    const lines: string[] = [];
    children.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        // Bare text node (can happen after paste)
        const text = node.textContent ?? "";
        if (text) lines.push(text);
        return;
      }
      if (!(node instanceof HTMLElement)) return;
      if (node.dataset?.placeholder === "1") return; // skip placeholder rows
      // Structured row: read last span (content span)
      const contentSpan = node.querySelector<HTMLSpanElement>(":scope > span:last-child");
      if (contentSpan) {
        lines.push(contentSpan.textContent ?? "");
      } else {
        // Browser-created bare element (e.g. <div>text</div> from Enter)
        lines.push(node.textContent ?? "");
      }
    });
    return lines.join("\n");
  }, []);

  // Update both sides' row backgrounds based on live comparison
  const updateHighlights = useCallback(() => {
    const rightPre = rightPreRef.current;
    const leftPre = leftPreRef.current;
    if (!rightPre) return;

    // Save cursor position before any DOM mutations
    const sel = window.getSelection();
    const anchorNode = sel?.anchorNode ?? null;

    const rightRows = rightPre.querySelectorAll<HTMLDivElement>(":scope > div");
    const leftRows = leftPre?.querySelectorAll<HTMLDivElement>(":scope > div");

    rightRows.forEach((rightRow, i) => {
      const rightIsPlaceholder = rightRow.dataset.placeholder === "1";
      const leftIsPlaceholder = rightRow.dataset.leftPlaceholder === "1";
      const leftText = leftTextsRef.current[i];

      // --- Right side ---
      if (!rightIsPlaceholder) {
        const contentSpan = rightRow.querySelector<HTMLSpanElement>(":scope > span:last-child");
        const currentText = contentSpan?.textContent ?? "";
        const cursorInSpan = contentSpan && anchorNode && contentSpan.contains(anchorNode);
        const markerSpan = rightRow.querySelector<HTMLSpanElement>(":scope > span:nth-child(2)");
        const isChanged = leftText === undefined || leftIsPlaceholder || currentText !== leftText;

        if (isChanged) {
          rightRow.style.background = BG_ADDED;
          rightRow.style.color = COLOR_ADDED;
          if (markerSpan) {
            markerSpan.textContent = "+";
            markerSpan.style.color = "oklch(0.723 0.219 149)";
            markerSpan.style.fontWeight = "bold";
          }
          if (contentSpan && !leftIsPlaceholder && leftText && currentText) {
            const { newSegments } = computeInlineHighlights(leftText, currentText);
            const cursorOff = cursorInSpan ? getCursorOffset(contentSpan) : -1;
            contentSpan.innerHTML = newSegments.map((seg) =>
              seg.highlight
                ? `<span style="background:oklch(0.723 0.219 149 / 25%);border-radius:2px;padding:0 1px">${escapeHtml(seg.text)}</span>`
                : escapeHtml(seg.text)
            ).join("");
            if (cursorOff >= 0) setCursorAtOffset(contentSpan, cursorOff);
          }
        } else {
          rightRow.style.background = "";
          rightRow.style.color = COLOR_DEFAULT;
          if (markerSpan) {
            markerSpan.textContent = " ";
            markerSpan.style.color = "";
            markerSpan.style.fontWeight = "";
          }
          if (contentSpan) {
            const cursorOff = cursorInSpan ? getCursorOffset(contentSpan) : -1;
            contentSpan.innerHTML = escapeHtml(currentText);
            if (cursorOff >= 0) setCursorAtOffset(contentSpan, cursorOff);
          }
        }
      }

      // --- Left side ---
      if (leftRows?.[i]) {
        const leftRow = leftRows[i];
        if (leftText === null) return;
        const rightContentSpan = rightRow.querySelector<HTMLSpanElement>(":scope > span:last-child");
        const rightText = rightContentSpan?.textContent ?? "";
        const leftContentSpan = leftRow.querySelector<HTMLSpanElement>(":scope > span:last-child");

        if (rightIsPlaceholder || leftText !== rightText) {
          leftRow.style.background = BG_REMOVED;
          leftRow.style.color = COLOR_REMOVED;
          if (leftContentSpan && !rightIsPlaceholder && leftText && rightText) {
            const { oldSegments } = computeInlineHighlights(leftText, rightText);
            leftContentSpan.innerHTML = oldSegments.map((seg) =>
              seg.highlight
                ? `<span style="background:oklch(0.704 0.191 22 / 25%);border-radius:2px;padding:0 1px">${escapeHtml(seg.text)}</span>`
                : escapeHtml(seg.text)
            ).join("");
          }
        } else {
          leftRow.style.background = "";
          leftRow.style.color = COLOR_DEFAULT;
          if (leftContentSpan) {
            leftContentSpan.innerHTML = escapeHtml(leftText);
          }
        }
      }
    });
  }, []);

  // Renumber right-side code lines and update markers after structural edits
  const updateRightStructure = useCallback(() => {
    if (!rightPreRef.current) return;
    let lineNum = 0;
    rightPreRef.current.childNodes.forEach((node) => {
      if (!(node instanceof HTMLElement)) return;
      if (node.dataset?.placeholder === "1") return;
      lineNum++;
      const spans = node.querySelectorAll<HTMLSpanElement>(":scope > span");
      if (spans.length >= 2) {
        // Update line number
        spans[0].textContent = String(lineNum);
      }
    });
  }, []);

  const processEdit = useCallback(() => {
    updateRightStructure();
    const code = readCodeFromDom();
    onCodeChange?.(code);
    updateHighlights();
  }, [updateRightStructure, readCodeFromDom, onCodeChange, updateHighlights]);

  const handleInput = processEdit;

  /** Find the row div (direct child of pre) and content span from a selection. */
  const findRowAndContent = useCallback(() => {
    const pre = rightPreRef.current;
    const sel = window.getSelection();
    if (!pre || !sel || sel.rangeCount === 0) return null;
    let node: Node | null = sel.anchorNode;
    let row: HTMLElement | null = null;
    while (node && node !== pre) {
      if (node instanceof HTMLElement && node.parentElement === pre) {
        row = node;
        break;
      }
      node = node.parentElement;
    }
    if (!row) return null;
    const contentSpan = row.querySelector<HTMLSpanElement>(":scope > span:last-child");
    return contentSpan ? { row, contentSpan } : null;
  }, []);

  /** Create a new editable row div on the right side. */
  const createRow = useCallback((text: string) => {
    const div = document.createElement("div");
    div.className = "flex";
    div.dataset.userRow = "1";
    div.style.color = COLOR_DEFAULT;
    div.innerHTML =
      `<span class="w-8 shrink-0 text-right pr-2 text-[11px] text-white/20 select-none" contenteditable="false" style="line-height:calc(13px * 1.6)"></span>`
      + `<span class="w-4 shrink-0 text-center select-none text-white/15" contenteditable="false" style="line-height:calc(13px * 1.6)"> </span>`
      + `<span class="flex-1 pr-3 whitespace-pre outline-none">${escapeHtml(text)}</span>`;
    return div;
  }, []);

  /** Create a placeholder row on the left side to align with a new right-side row. */
  const createLeftPlaceholder = useCallback(() => {
    const div = document.createElement("div");
    div.className = "flex";
    div.style.background = "oklch(0.723 0.219 149 / 4%)";
    div.style.color = COLOR_DEFAULT;
    div.dataset.userPlaceholder = "1";
    div.innerHTML =
      `<span class="w-8 shrink-0 text-right pr-2 text-[11px] text-white/20 select-none" style="line-height:calc(13px * 1.6)"></span>`
      + `<span class="w-4 shrink-0 text-center select-none text-white/15" style="line-height:calc(13px * 1.6)"> </span>`
      + `<span class="flex-1 pr-3 whitespace-pre"></span>`;
    return div;
  }, []);

  /** Insert a left placeholder at the same position as a right-side row. */
  const insertLeftPlaceholder = useCallback((rightRow: HTMLElement) => {
    const leftPre = leftPreRef.current;
    const rightPre = rightPreRef.current;
    if (!leftPre || !rightPre) return;
    const rightIndex = Array.from(rightPre.children).indexOf(rightRow);
    const leftChildren = Array.from(leftPre.children);
    const placeholder = createLeftPlaceholder();
    if (rightIndex < leftChildren.length) {
      leftPre.insertBefore(placeholder, leftChildren[rightIndex]);
    } else {
      leftPre.appendChild(placeholder);
    }
  }, [createLeftPlaceholder]);

  /** Remove the left-side placeholder at the same index as a right-side row (if user-created). */
  const removeLeftPlaceholder = useCallback((rightRow: HTMLElement) => {
    const leftPre = leftPreRef.current;
    const rightPre = rightPreRef.current;
    if (!leftPre || !rightPre) return;
    const rightIndex = Array.from(rightPre.children).indexOf(rightRow);
    const leftChild = leftPre.children[rightIndex] as HTMLElement | undefined;
    if (leftChild?.dataset?.userPlaceholder === "1") {
      leftChild.remove();
    }
  }, []);

  /** Find the previous editable row (skip placeholders). */
  const findPrevEditableRow = useCallback((row: HTMLElement) => {
    let prev = row.previousElementSibling as HTMLElement | null;
    while (prev && prev.dataset?.placeholder === "1") {
      prev = prev.previousElementSibling as HTMLElement | null;
    }
    return prev;
  }, []);

  /** Find the next editable row (skip placeholders). */
  const findNextEditableRow = useCallback((row: HTMLElement) => {
    let next = row.nextElementSibling as HTMLElement | null;
    while (next && next.dataset?.placeholder === "1") {
      next = next.nextElementSibling as HTMLElement | null;
    }
    return next;
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const sel = window.getSelection();
      if (!sel) return;
      if (!sel.isCollapsed) sel.deleteFromDocument();
      const found = findRowAndContent();
      if (!found) return;
      const { row, contentSpan } = found;
      const offset = getCursorOffset(contentSpan);
      const text = contentSpan.textContent ?? "";
      contentSpan.textContent = text.slice(0, offset);
      const newRow = createRow(text.slice(offset));
      row.after(newRow);
      insertLeftPlaceholder(newRow);
      // Keep leftTextsRef in sync — insert null at new row's index
      const newIndex = Array.from(rightPreRef.current!.children).indexOf(newRow);
      leftTextsRef.current.splice(newIndex, 0, null);
      const newContent = newRow.querySelector(":scope > span:last-child") as HTMLElement;
      if (newContent) setCursorAtOffset(newContent, 0);
      processEdit();
    } else if (e.key === "Backspace") {
      const sel = window.getSelection();
      if (!sel) return;
      // If there's a selection, let browser handle deletion but prevent structural damage
      if (!sel.isCollapsed) {
        e.preventDefault();
        sel.deleteFromDocument();
        processEdit();
        return;
      }
      const found = findRowAndContent();
      if (!found) return;
      const { row, contentSpan } = found;
      const offset = getCursorOffset(contentSpan);
      if (offset === 0) {
        // At start of line — merge with previous editable line
        e.preventDefault();
        const prevRow = findPrevEditableRow(row);
        if (!prevRow) return; // first line, nothing to merge
        const prevContent = prevRow.querySelector<HTMLSpanElement>(":scope > span:last-child");
        if (!prevContent) return;
        const prevLen = (prevContent.textContent ?? "").length;
        prevContent.textContent = (prevContent.textContent ?? "") + (contentSpan.textContent ?? "");
        // Remove from leftTextsRef before DOM removal
        const rowIndex = Array.from(rightPreRef.current!.children).indexOf(row);
        leftTextsRef.current.splice(rowIndex, 1);
        removeLeftPlaceholder(row);
        row.remove();
        setCursorAtOffset(prevContent, prevLen);
        processEdit();
      }
      // else: not at start, let browser handle normal character deletion
    } else if (e.key === "Delete") {
      const sel = window.getSelection();
      if (!sel) return;
      if (!sel.isCollapsed) {
        e.preventDefault();
        sel.deleteFromDocument();
        processEdit();
        return;
      }
      const found = findRowAndContent();
      if (!found) return;
      const { row, contentSpan } = found;
      const offset = getCursorOffset(contentSpan);
      const text = contentSpan.textContent ?? "";
      if (offset === text.length) {
        // At end of line — merge next line into this one
        e.preventDefault();
        const nextRow = findNextEditableRow(row);
        if (!nextRow) return;
        const nextContent = nextRow.querySelector<HTMLSpanElement>(":scope > span:last-child");
        if (!nextContent) return;
        contentSpan.textContent = text + (nextContent.textContent ?? "");
        const nextIndex = Array.from(rightPreRef.current!.children).indexOf(nextRow);
        leftTextsRef.current.splice(nextIndex, 1);
        removeLeftPlaceholder(nextRow);
        nextRow.remove();
        setCursorAtOffset(contentSpan, offset);
        processEdit();
      }
      // else: not at end, let browser handle normal character deletion
    }
  }, [findRowAndContent, createRow, findPrevEditableRow, findNextEditableRow, insertLeftPlaceholder, removeLeftPlaceholder, processEdit]);

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasteText = e.clipboardData.getData("text/plain");
    if (!pasteText) return;
    const sel = window.getSelection();
    if (!sel) return;
    // Delete selection if any
    if (!sel.isCollapsed) sel.deleteFromDocument();

    const lines = pasteText.split("\n");
    if (lines.length === 1) {
      // Single line — insert inline
      document.execCommand("insertText", false, pasteText);
      processEdit();
      return;
    }
    // Multi-line paste
    const found = findRowAndContent();
    if (!found) return;
    const { row, contentSpan } = found;
    const offset = getCursorOffset(contentSpan);
    const currentText = contentSpan.textContent ?? "";
    const before = currentText.slice(0, offset);
    const after = currentText.slice(offset);
    // First pasted line merges with text before cursor
    contentSpan.textContent = before + lines[0];
    // Create rows for remaining lines (with left-side placeholders + leftTextsRef sync)
    let lastRow: HTMLElement = row;
    for (let i = 1; i < lines.length; i++) {
      const lineText = i === lines.length - 1 ? lines[i] + after : lines[i];
      const newRow = createRow(lineText);
      lastRow.after(newRow);
      insertLeftPlaceholder(newRow);
      const newIndex = Array.from(rightPreRef.current!.children).indexOf(newRow);
      leftTextsRef.current.splice(newIndex, 0, null);
      lastRow = newRow;
    }
    // Cursor at end of last pasted content (before "after" text)
    const lastContent = lastRow.querySelector(":scope > span:last-child") as HTMLElement;
    if (lastContent) setCursorAtOffset(lastContent, lines[lines.length - 1].length);
    processEdit();
  }, [findRowAndContent, createRow, insertLeftPlaceholder, processEdit]);

  const lineStyle = (type: DiffLine["type"], side: "left" | "right") => {
    if (type === "removed") {
      return side === "left"
        ? "bg-[oklch(0.704_0.191_22_/_8%)] text-[oklch(0.85_0.12_22)]"
        : "bg-[oklch(0.704_0.191_22_/_4%)]";
    }
    if (type === "added") {
      return side === "right"
        ? "bg-[oklch(0.723_0.219_149_/_8%)] text-[oklch(0.85_0.14_149)]"
        : "bg-[oklch(0.723_0.219_149_/_4%)]";
    }
    return "text-white/70";
  };

  const markerStyle = (type: DiffLine["type"], side: "left" | "right") => {
    if (type === "removed" && side === "left")
      return "text-[oklch(0.704_0.191_22)] font-bold";
    if (type === "added" && side === "right")
      return "text-[oklch(0.723_0.219_149)] font-bold";
    return "text-white/15";
  };

  const marker = (type: DiffLine["type"], side: "left" | "right") => {
    if (type === "removed" && side === "left") return "-";
    if (type === "added" && side === "right") return "+";
    return " ";
  };

  function renderLineContent(line: RowEntry, side: "left" | "right") {
    if (line.segments) {
      const highlightBg =
        side === "left"
          ? "bg-[oklch(0.704_0.191_22_/_25%)]"
          : "bg-[oklch(0.723_0.219_149_/_25%)]";
      return (
        <span className="flex-1 pr-3 whitespace-pre">
          {line.segments.map((seg, j) =>
            seg.highlight ? (
              <span key={j} className={`${highlightBg} rounded-sm px-[1px]`}>
                {seg.text}
              </span>
            ) : (
              <span key={j}>{seg.text}</span>
            ),
          )}
        </span>
      );
    }
    return <span className="flex-1 pr-3 whitespace-pre">{line.text}</span>;
  }

  // ---- Editable mode ----
  if (editable) {
    return (
      <div
        className="flex h-full overflow-hidden rounded-lg border"
        style={{ borderColor: "oklch(1 0 0 / 8%)" }}
      >
        {/* Left: Current code (read-only, paired with right side) */}
        <div
          ref={leftScrollRef}
          onScroll={handleLeftScroll}
          className="flex-1 overflow-auto border-r"
          style={{ borderColor: "oklch(1 0 0 / 8%)" }}
        >
          <div
            className="sticky top-0 z-10 px-3 py-1.5 text-[11px] font-semibold text-white/40 uppercase tracking-wider border-b bg-[oklch(0.12_0.01_280)]"
            style={{ borderColor: "oklch(1 0 0 / 6%)" }}
          >
            Current
          </div>
          <pre ref={leftPreRef} className="text-[13px] font-mono leading-[1.6] min-w-fit" />
        </div>

        {/* Right: Proposed code (contentEditable lines, paired with left side) */}
        <div ref={rightScrollRef} onScroll={handleRightScroll} className="flex-1 overflow-auto">
          <div
            className="sticky top-0 z-10 px-3 py-1.5 text-[11px] font-semibold text-white/40 uppercase tracking-wider border-b bg-[oklch(0.12_0.01_280)]"
            style={{ borderColor: "oklch(1 0 0 / 6%)" }}
          >
            Proposed (editable)
          </div>
          <pre
            ref={rightPreRef}
            contentEditable
            suppressContentEditableWarning
            className="text-[13px] font-mono leading-[1.6] min-w-fit outline-none"
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
          />
        </div>
      </div>
    );
  }

  // ---- Read-only mode (default) ----
  return (
    <div
      className="flex h-full overflow-hidden rounded-lg border"
      style={{ borderColor: "oklch(1 0 0 / 8%)" }}
    >
      {/* Left: Current code */}
      <div
        ref={leftScrollRef}
        onScroll={handleLeftScroll}
        className="flex-1 overflow-auto border-r"
        style={{ borderColor: "oklch(1 0 0 / 8%)" }}
      >
        <div
          className="sticky top-0 z-10 px-3 py-1.5 text-[11px] font-semibold text-white/40 uppercase tracking-wider border-b bg-[oklch(0.12_0.01_280)]"
          style={{ borderColor: "oklch(1 0 0 / 6%)" }}
        >
          Current
        </div>
        <pre className="text-[13px] font-mono leading-[1.6] min-w-fit">
          {leftLines.map((line, i) => (
            <div key={i} className={`flex ${lineStyle(line.type, "left")}`}>
              <span className="w-8 shrink-0 text-right pr-2 text-[11px] leading-[1.6] text-white/20 select-none">
                {line.num ?? ""}
              </span>
              <span
                className={`w-4 shrink-0 text-center text-[13px] leading-[1.6] select-none ${markerStyle(line.type, "left")}`}
              >
                {marker(line.type, "left")}
              </span>
              {renderLineContent(line, "left")}
            </div>
          ))}
        </pre>
      </div>

      {/* Right: Proposed code */}
      <div ref={rightScrollRef} onScroll={handleRightScroll} className="flex-1 overflow-auto">
        <div
          className="sticky top-0 z-10 px-3 py-1.5 text-[11px] font-semibold text-white/40 uppercase tracking-wider border-b bg-[oklch(0.12_0.01_280)]"
          style={{ borderColor: "oklch(1 0 0 / 6%)" }}
        >
          Proposed
        </div>
        <pre className="text-[13px] font-mono leading-[1.6] min-w-fit">
          {rightLines.map((line, i) => (
            <div key={i} className={`flex ${lineStyle(line.type, "right")}`}>
              <span className="w-8 shrink-0 text-right pr-2 text-[11px] leading-[1.6] text-white/20 select-none">
                {line.num ?? ""}
              </span>
              <span
                className={`w-4 shrink-0 text-center text-[13px] leading-[1.6] select-none ${markerStyle(line.type, "right")}`}
              >
                {marker(line.type, "right")}
              </span>
              {renderLineContent(line, "right")}
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
}
