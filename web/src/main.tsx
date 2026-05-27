import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

// StrictMode is intentionally omitted. The <strudel-editor> web component
// renders CodeMirror in the light DOM and does not support React's
// StrictMode double-mount/unmount cycle — it causes duplicate editors.
const root = document.getElementById("root")!;
const ssgPath = root.dataset.ssgPath;

// Remove SSG cloak (hiding class set by inline <head> script for path mismatches)
document.documentElement.classList.remove("ssg-mismatch");

if (ssgPath && ssgPath === window.location.pathname) {
  // Current route matches the pre-rendered page — hydrate existing HTML
  hydrateRoot(root, <App />);
} else {
  // Non-prerendered route, or SSG fallback serving a different path.
  // Clear any pre-rendered content and render from scratch.
  if (root.firstChild) root.textContent = "";
  createRoot(root).render(<App />);
}

