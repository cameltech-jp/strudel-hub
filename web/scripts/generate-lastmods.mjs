// Pre-computes git commit dates for files prerender.mjs uses to populate
// <lastmod> in sitemap.xml and `dateModified` in BlogPosting JSON-LD.
//
// Run from outside Docker (e.g. server/deploy.sh) so the build container
// doesn't need .git. Output is written to web/.lastmods.json which is
// included by `COPY web/ ./` in the Dockerfile and consumed by
// prerender.mjs (which falls back to live git lookup if the file is
// absent — useful for `npm run build` during local dev).

import { execFileSync } from "child_process";
import { writeFileSync, readdirSync } from "fs";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = resolve(__dirname, "..");

// Static page source files — must mirror `sourceFile` entries in
// prerender.mjs's `staticRoutes`. Update both together.
const staticPageFiles = [
  "src/pages/LandingPage.tsx",
  "src/pages/TermsPage.tsx",
  "src/pages/PrivacyPage.tsx",
  "src/pages/AboutPage.tsx",
  "src/pages/docs/GettingStartedPage.tsx",
  "src/pages/docs/ApiReferencePage.tsx",
  "src/pages/docs/ApiUsagePage.tsx",
  "src/pages/docs/ClaudeSkillPage.tsx",
  "src/pages/docs/MusicXmlImportPage.tsx",
  "src/pages/docs/StrudelBasicsPage.tsx",
];

const postsDir = join(WEB_ROOT, "src/content/posts");
const postFiles = readdirSync(postsDir)
  .filter((f) => f.endsWith(".md"))
  .map((f) => `src/content/posts/${f}`);

const allFiles = [...staticPageFiles, ...postFiles];

const lastmods = {};
for (const file of allFiles) {
  try {
    const out = execFileSync(
      "git",
      ["log", "-1", "--format=%cI", "--", file],
      { cwd: WEB_ROOT, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    if (out) lastmods[file] = out;
  } catch {
    // file untracked or git unavailable — silently skip
  }
}

const outPath = join(WEB_ROOT, ".lastmods.json");
writeFileSync(outPath, JSON.stringify(lastmods, null, 2) + "\n");
console.log(
  `Wrote ${Object.keys(lastmods).length}/${allFiles.length} entries to .lastmods.json`,
);
