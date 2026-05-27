// Bidirectional carrier for SSG initial data.
//
// At build time, prerender.mjs fetches API data and calls `setSSGData()`
// before `renderToString`, so React components can read it during SSR via
// `getInitialData()`. The data is also embedded in the HTML as
// <script id="__INITIAL_DATA__" type="application/json">…</script>, and on
// the client `getInitialData()` reads from there — keeping the SSR and
// hydration first renders consistent.

let ssgData: unknown = null;

export function setSSGData(data: unknown): void {
  ssgData = data;
}

export function clearSSGData(): void {
  ssgData = null;
}

export function getInitialData<T = unknown>(): T | null {
  if (typeof document === "undefined") {
    return ssgData as T | null;
  }
  const el = document.getElementById("__INITIAL_DATA__");
  if (!el?.textContent) return null;
  try {
    return JSON.parse(el.textContent) as T;
  } catch {
    return null;
  }
}
