/**
 * Browser-native XML parsing helpers using DOMParser.
 * Equivalent to Python's ElementTree helpers with namespace stripping.
 */

export function parseXml(xmlString: string): Document {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, "application/xml");
  const parseError = doc.querySelector("parsererror");
  if (parseError) {
    throw new Error(`Invalid XML: ${parseError.textContent}`);
  }
  return doc;
}

/** Find first child element with matching localName (namespace-safe). */
export function find(el: Element, tag: string): Element | null {
  for (let i = 0; i < el.children.length; i++) {
    if (el.children[i].localName === tag) {
      return el.children[i];
    }
  }
  return null;
}

/** Find all child elements with matching localName (namespace-safe). */
export function findAll(el: Element, tag: string): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < el.children.length; i++) {
    if (el.children[i].localName === tag) {
      result.push(el.children[i]);
    }
  }
  return result;
}

/** Get text content of an element, or empty string. */
export function text(el: Element | null): string {
  if (!el || !el.textContent) return "";
  return el.textContent.trim();
}

/** Get integer value of an element's text, with fallback. */
export function intVal(el: Element | null, defaultVal: number = 0): number {
  const t = text(el);
  if (!t) return defaultVal;
  const n = parseInt(t, 10);
  return isNaN(n) ? defaultVal : n;
}

/** Get float value of an element's text, with fallback. */
export function floatVal(el: Element | null, defaultVal: number = 0.0): number {
  const t = text(el);
  if (!t) return defaultVal;
  const n = parseFloat(t);
  return isNaN(n) ? defaultVal : n;
}
