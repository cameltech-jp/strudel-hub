import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "fs";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";
import { execFileSync } from "child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(__dirname, "../dist");
const BASE_URL = "https://strudelhub.com";

// Build-time API source for /explore + /explore/:id pre-rendering.
// Defaults to production; override with EXPLORE_API_BASE for staging or
// local builds (e.g. http://localhost:8000/api). Set to empty string to
// disable piece pre-rendering entirely.
const EXPLORE_API_BASE = process.env.EXPLORE_API_BASE ?? `${BASE_URL}/api`;

// Cap how many published pieces we pre-render in a single build.
// Prevents runaway HTML generation if the catalog grows large; older pieces
// still hydrate via client-side fetch when navigated to.
const PIECE_PRERENDER_CAP = 200;

// First-page size of /explore — must match `PAGE_SIZE` in ExplorePage.tsx.
// Only this many pieces are inlined into /explore's __INITIAL_DATA__ so the
// initial render matches the paginated UI (the full PIECE_PRERENDER_CAP set
// is still used to generate per-piece detail HTML).
const EXPLORE_INDEX_PAGE_SIZE = 18;

// Per-request timeout and parallel batch size for build-time fetches.
const FETCH_TIMEOUT_MS = 10_000;
const FETCH_CONCURRENCY = 8;

const { render, ALL_POSTS, ALL_POSTS_JA } = await import(join(DIST, "server/entry-ssg.js"));

const template = readFileSync(join(DIST, "index.html"), "utf-8");

// Save the original SPA shell as a fallback for non-prerendered routes
// (auth pages, sessions, dashboard, 404s). The FastAPI server (app.py)
// returns this for any path that doesn't match a pre-rendered file, so
// adding `robots: noindex` here keeps /login, /sessions/*, /api-keys,
// /account, etc. out of search indexes without per-page work. Pre-rendered
// pages have their own HTML files and are unaffected.
const fallbackHtml = template.replace(
  "</head>",
  '    <meta name="robots" content="noindex,follow">\n  </head>',
);
writeFileSync(join(DIST, "200.html"), fallbackHtml);

// ── Static routes ────────────────────────────────────────────────────
//
// `sourceFile` (relative to web/) is used to compute <lastmod> from the
// file's last git commit date. Optional — if missing or git fails, the
// sitemap entry is emitted without a lastmod.
const staticRoutes = [
  {
    path: "/",
    title: "StrudelHub — Code Music. Share the Stage.",
    description:
      "Create Strudel patterns with AI, code live in your browser, and share your music with the community — no installs, no setup.",
    sourceFile: "src/pages/LandingPage.tsx",
  },
  {
    path: "/terms",
    title: "Terms of Service | StrudelHub",
    description:
      "Terms of Service for StrudelHub, the collaborative music live-coding platform.",
    sourceFile: "src/pages/TermsPage.tsx",
  },
  {
    path: "/privacy",
    title: "Privacy Policy | StrudelHub",
    description:
      "Privacy Policy for StrudelHub. Learn how we handle your data.",
    sourceFile: "src/pages/PrivacyPage.tsx",
  },
  {
    path: "/about",
    title: "About StrudelHub",
    description:
      "Learn about StrudelHub — a collaborative platform for creating, sharing, and discovering music through live-coding with AI.",
    sourceFile: "src/pages/AboutPage.tsx",
  },
  {
    path: "/docs/getting-started",
    title: "Getting Started | StrudelHub Docs",
    description:
      "Get started with StrudelHub. Create an account, get an API key, and start making music with AI.",
    sourceFile: "src/pages/docs/GettingStartedPage.tsx",
  },
  {
    path: "/docs/api-reference",
    title: "API Reference | StrudelHub Docs",
    description:
      "Complete REST API reference for StrudelHub. Endpoints for sessions, playback, and version history.",
    sourceFile: "src/pages/docs/ApiReferencePage.tsx",
  },
  {
    path: "/docs/api-usage",
    title: "How to Use the API | StrudelHub Docs",
    description:
      "Learn how to use the StrudelHub API to control sessions programmatically with an AI agent or script.",
    sourceFile: "src/pages/docs/ApiUsagePage.tsx",
  },
  {
    path: "/docs/claude-skill",
    title: "Connect with Claude | StrudelHub Docs",
    description:
      "Learn how to connect Claude AI to StrudelHub for AI-powered music creation.",
    sourceFile: "src/pages/docs/ClaudeSkillPage.tsx",
  },
  {
    path: "/docs/musicxml-import",
    title: "MusicXML Import | StrudelHub Docs",
    description:
      "Import MusicXML sheet music files and convert them to playable Strudel patterns in the browser.",
    sourceFile: "src/pages/docs/MusicXmlImportPage.tsx",
  },
  {
    path: "/docs/strudel-basics",
    title: "Strudel Basics | StrudelHub Docs",
    description:
      "Learn the basics of Strudel, the music live-coding language that powers StrudelHub.",
    sourceFile: "src/pages/docs/StrudelBasicsPage.tsx",
  },
];

// Get the last git commit date (ISO) for a file. Returns null on failure
// so the build never breaks if git is unavailable or the file is untracked.
//
// Resolution order:
//  1. web/.lastmods.json — pre-computed by scripts/generate-lastmods.mjs
//     before docker build, so the container doesn't need .git.
//  2. live `git log` — used during local `npm run build` where .git is
//     present in the repo root.
//  3. null — fail-soft.
const WEB_ROOT = resolve(__dirname, "..");

let precomputedLastmods = {};
try {
  const path = join(WEB_ROOT, ".lastmods.json");
  precomputedLastmods = JSON.parse(readFileSync(path, "utf-8"));
  console.log(
    `Loaded ${Object.keys(precomputedLastmods).length} precomputed lastmods from .lastmods.json`,
  );
} catch {
  // file absent or invalid — gitLastCommitDate falls through to live git
}

const gitDateCache = new Map();
function gitLastCommitDate(relPath) {
  if (!relPath) return null;
  if (relPath in precomputedLastmods) return precomputedLastmods[relPath];
  if (gitDateCache.has(relPath)) return gitDateCache.get(relPath);
  let result = null;
  try {
    const out = execFileSync(
      "git",
      ["log", "-1", "--format=%cI", "--", relPath],
      { cwd: WEB_ROOT, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    if (out) result = out;
  } catch {
    // git missing, not a repo, or file untracked — sitemap omits lastmod
  }
  gitDateCache.set(relPath, result);
  return result;
}

// ── Blog routes (discovered from bundled post data) ──────────────────

// Build a set of JA slugs for fast lookup
const jaSlugs = new Set(ALL_POSTS_JA.map((p) => p.slug));
const enSlugs = new Set(ALL_POSTS.map((p) => p.slug));

const blogRoutes = [
  // English blog
  {
    path: "/blog",
    title: "Blog | StrudelHub",
    description:
      "Thoughts on music, code, and AI from the StrudelHub team.",
    lang: "en",
  },
  ...ALL_POSTS.map((post) => ({
    path: `/blog/${post.slug}`,
    title: `${post.title} | StrudelHub Blog`,
    description: post.excerpt,
    ogImage: post.coverImage,
    lang: "en",
    slug: post.slug,
    post,
  })),
  // Japanese blog
  {
    path: "/ja/blog",
    title: "ブログ | StrudelHub",
    description:
      "音楽、コード、AIについてStrudelHubチームの考察。",
    lang: "ja",
  },
  ...ALL_POSTS_JA.map((post) => ({
    path: `/ja/blog/${post.slug}`,
    title: `${post.title} | StrudelHub ブログ`,
    description: post.excerpt,
    ogImage: post.coverImage,
    lang: "ja",
    slug: post.slug,
    post,
  })),
];

// ── Explore routes (fetched live from the API) ───────────────────────
//
// Pre-renders the /explore index (recent pieces + popular tags) and one
// HTML file per published piece. Fail-soft: if the API is unreachable
// the build still succeeds, just without piece pre-rendering — /explore
// will fall back to client-side data fetch.

async function fetchJson(path) {
  const res = await fetch(`${EXPLORE_API_BASE}${path}`, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`);
  return res.json();
}

// Run an async mapper over `items` with bounded concurrency.
async function mapConcurrent(items, limit, fn) {
  const results = [];
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

let exploreInitial = null;
const pieceDetails = [];

if (EXPLORE_API_BASE) {
  try {
    const [piecesRes, tagsRes] = await Promise.all([
      fetchJson(`/explore?sort=recent&page=1&limit=${PIECE_PRERENDER_CAP}`),
      fetchJson(`/explore/tags`),
    ]);
    exploreInitial = {
      pieces: piecesRes.pieces.slice(0, EXPLORE_INDEX_PAGE_SIZE),
      total: piecesRes.total,
      page: piecesRes.page,
      tags: tagsRes.tags,
    };

    const fetched = await mapConcurrent(
      piecesRes.pieces,
      FETCH_CONCURRENCY,
      async (p) => {
        try {
          return await fetchJson(`/pieces/${p.id}`);
        } catch (err) {
          console.warn(`  ✗ Skipping piece ${p.id}: ${err.message}`);
          return null;
        }
      },
    );
    for (const detail of fetched) if (detail) pieceDetails.push(detail);

    console.log(
      `Fetched ${pieceDetails.length}/${piecesRes.pieces.length} pieces from ${EXPLORE_API_BASE}`,
    );
  } catch (err) {
    console.warn(
      `\n⚠ Could not fetch explore data from ${EXPLORE_API_BASE}: ${err.message}`,
    );
    console.warn("  /explore will be pre-rendered without initial data.\n");
  }
}

// Truncate piece description to a meta-description-friendly length.
function truncateDesc(text, max = 160) {
  if (!text) return "";
  if (text.length <= max) return text;
  return text.slice(0, max - 1).trimEnd() + "…";
}

const exploreRoutes = [
  {
    path: "/explore",
    title: "Explore | StrudelHub",
    description:
      "Discover live-coded music pieces from the StrudelHub community. Browse, play, and remix sessions created with AI.",
    initialData: exploreInitial,
  },
  ...pieceDetails.map((piece) => ({
    path: `/explore/${piece.id}`,
    title: `${piece.title} | StrudelHub`,
    description:
      truncateDesc(piece.description) ||
      `${piece.title} — a live-coded piece by ${piece.author.username} on StrudelHub.`,
    initialData: piece,
    pieceId: piece.id,
    publishedAt: piece.published_at,
    updatedAt: piece.updated_at,
  })),
];

const routes = [...staticRoutes, ...blogRoutes, ...exploreRoutes];

// Escape special characters for safe injection into HTML attributes.
const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ── Hreflang helper ──────────────────────────────────────────────────
function getHreflangTags(route) {
  if (!route.lang) return "";
  const isBlogIndex = route.path === "/blog" || route.path === "/ja/blog";

  if (isBlogIndex) {
    // Blog index always has both language versions
    return [
      `<link rel="alternate" hreflang="en" href="${BASE_URL}/blog">`,
      `<link rel="alternate" hreflang="ja" href="${BASE_URL}/ja/blog">`,
      `<link rel="alternate" hreflang="x-default" href="${BASE_URL}/blog">`,
    ].join("\n    ");
  }

  if (!route.slug) return "";

  // Post page — only emit hreflang if translation exists in both languages
  const hasEn = enSlugs.has(route.slug);
  const hasJa = jaSlugs.has(route.slug);
  if (!hasEn || !hasJa) return "";

  return [
    `<link rel="alternate" hreflang="en" href="${BASE_URL}/blog/${route.slug}">`,
    `<link rel="alternate" hreflang="ja" href="${BASE_URL}/ja/blog/${route.slug}">`,
    `<link rel="alternate" hreflang="x-default" href="${BASE_URL}/blog/${route.slug}">`,
  ].join("\n    ");
}

// Escape JSON for safe embedding inside <script>…</script>:
// - `<` and `>` so `</script>`, `<!--`, and `-->` can't terminate the tag
// - U+2028 / U+2029 line separators, which are legal in JSON strings as of
//   ES2019 but are raw line terminators inside <script> for older parsers
//   and most CDN minifiers, breaking JSON.parse on the client.
function safeJson(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

// ── Social / structured data helpers ─────────────────────────────────
//
// Default Open Graph / Twitter image used on pages that don't set their
// own (homepage, docs, about, terms, privacy, /explore, piece pages).
// Blog posts override with their cover image. icon-512x512 isn't a
// 1200×630 social card, but Facebook/Twitter crop it acceptably and it's
// vastly better than no preview. Replace with a dedicated /og-default.webp
// (1200×630, branded) when one is produced.
const DEFAULT_OG_IMAGE = "/icon-512x512.png";
const SITE_NAME = "StrudelHub";

const ORG_LD = {
  "@type": "Organization",
  name: SITE_NAME,
  url: BASE_URL,
  logo: `${BASE_URL}/icon-512x512.png`,
};

// Build JSON-LD payload(s) for a route. Returns an array of schema
// objects. Always includes Organization; adds WebSite on the homepage
// and BlogPosting on blog posts.
function buildJsonLd(route) {
  const url = `${BASE_URL}${route.path}`;
  const out = [{ "@context": "https://schema.org", ...ORG_LD }];

  if (route.path === "/") {
    out.push({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: BASE_URL,
      description: route.description,
    });
  }

  if (route.post) {
    const datePublished = new Date(route.post.date).toISOString();
    // Frontmatter has no `updatedAt`; use the post markdown's last git
    // commit so revisions are reflected. Falls back to publish date when
    // git is unavailable (e.g. CI without .git in the build context).
    const postFile = `src/content/posts/${route.post.slug}${route.lang === "ja" ? ".ja" : ""}.md`;
    const dateModified = gitLastCommitDate(postFile) ?? datePublished;
    out.push({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: route.post.title,
      description: route.post.excerpt,
      datePublished,
      dateModified,
      author: { "@type": "Person", name: route.post.author },
      ...(route.post.coverImage
        ? { image: `${BASE_URL}${route.post.coverImage}` }
        : {}),
      url,
      mainEntityOfPage: url,
      inLanguage: route.lang === "ja" ? "ja" : "en",
      publisher: {
        "@type": "Organization",
        name: SITE_NAME,
        logo: { "@type": "ImageObject", url: `${BASE_URL}/icon-512x512.png` },
      },
    });
  }

  return out;
}

// ── Pre-render pages ─────────────────────────────────────────────────
let count = 0;

for (const route of routes) {
  const html = render(route.path, route.initialData);

  let page = template;

  // Inject pre-rendered HTML into the root element.
  // data-ssg-path lets the client know which route was pre-rendered so it
  // can decide between hydrateRoot (path matches) and createRoot (fallback).
  page = page.replace(
    '<div id="root"></div>',
    `<div id="root" data-ssg-path="${route.path}">${html}</div>`,
  );

  // Set page-specific title
  page = page.replace("<title>StrudelHub</title>", `<title>${esc(route.title)}</title>`);

  // Set lang attribute and RSS feed link for Japanese pages
  if (route.lang === "ja") {
    page = page.replace('<html lang="en"', '<html lang="ja"');
    page = page.replace(
      'href="/blog/rss.xml"',
      'href="/ja/blog/rss.xml"',
    );
    page = page.replace(
      'title="StrudelHub Blog"',
      'title="StrudelHub ブログ"',
    );
  }

  // Inject meta tags + inline cloak script that prevents flash of wrong
  // content when index.html is served as the SPA fallback for a different route.
  // This runs in <head> before any body content is parsed or painted.
  const hreflang = getHreflangTags(route);
  const isArticle =
    route.path.startsWith("/blog/") || route.path.startsWith("/ja/blog/");
  const canonicalUrl = `${BASE_URL}${route.path}`;
  const ogImage = route.ogImage ?? DEFAULT_OG_IMAGE;
  const ogImageUrl = `${BASE_URL}${ogImage}`;
  const ldScripts = buildJsonLd(route)
    .map((schema) => `<script type="application/ld+json">${safeJson(schema)}</script>`)
    .join("\n    ");
  const headTags = [
    `<link rel="canonical" href="${canonicalUrl}">`,
    `<meta name="description" content="${esc(route.description)}">`,
    `<meta property="og:title" content="${esc(route.title)}">`,
    `<meta property="og:description" content="${esc(route.description)}">`,
    `<meta property="og:type" content="${isArticle ? "article" : "website"}">`,
    `<meta property="og:url" content="${canonicalUrl}">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:image" content="${ogImageUrl}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(route.title)}">`,
    `<meta name="twitter:description" content="${esc(route.description)}">`,
    `<meta name="twitter:image" content="${ogImageUrl}">`,
    hreflang,
    ldScripts,
    `<style id="ssg-cloak">.ssg-mismatch #root{display:none}</style>`,
    `<script>if("${route.path}"!==location.pathname)document.documentElement.classList.add("ssg-mismatch")</script>`,
  ]
    .filter(Boolean)
    .join("\n    ");
  page = page.replace("</head>", `    ${headTags}\n  </head>`);

  // Inject SSG initial data so the client can hydrate without re-fetching.
  // Placed just before </body> so module scripts (deferred by default) read
  // it during their first execution.
  if (route.initialData) {
    const dataScript = `<script id="__INITIAL_DATA__" type="application/json">${safeJson(route.initialData)}</script>`;
    page = page.replace("</body>", `    ${dataScript}\n  </body>`);
  }

  // Write to dist
  const filePath =
    route.path === "/"
      ? join(DIST, "index.html")
      : join(DIST, route.path, "index.html");

  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, page);

  count++;
  console.log(`  SSG ${route.path} -> ${filePath.replace(DIST, "dist")}`);
}

console.log(`\nPre-rendered ${count} pages.`);

// ── Sitemap ──────────────────────────────────────────────────────────

// Helper: generate xhtml:link alternates for a blog slug if both translations exist
function sitemapAlternates(slug) {
  if (!enSlugs.has(slug) || !jaSlugs.has(slug)) return "";
  return [
    `    <xhtml:link rel="alternate" hreflang="en" href="${BASE_URL}/blog/${slug}"/>`,
    `    <xhtml:link rel="alternate" hreflang="ja" href="${BASE_URL}/ja/blog/${slug}"/>`,
  ].join("\n");
}

function sitemapBlogIndexAlternates() {
  return [
    `    <xhtml:link rel="alternate" hreflang="en" href="${BASE_URL}/blog"/>`,
    `    <xhtml:link rel="alternate" hreflang="ja" href="${BASE_URL}/ja/blog"/>`,
  ].join("\n");
}

// Pick the most recent date from a list of ISO-ish strings (used as the
// lastmod for index pages whose content reflects their children).
function maxDate(dates) {
  let best = null;
  for (const d of dates) {
    if (!d) continue;
    if (!best || d > best) best = d;
  }
  return best;
}

const latestPostEn = maxDate(ALL_POSTS.map((p) => p.date));
const latestPostJa = maxDate(ALL_POSTS_JA.map((p) => p.date));
const latestPiece = maxDate(pieceDetails.map((p) => p.updated_at));

// Map of static path → source file for git-based lastmod lookup.
const staticSource = Object.fromEntries(
  staticRoutes.map((r) => [r.path, r.sourceFile]),
);

const sitemapEntries = [
  { path: "/", priority: "1.0", lastmod: gitLastCommitDate(staticSource["/"]) },
  { path: "/explore", priority: "0.8", lastmod: latestPiece },
  {
    path: "/blog",
    priority: "0.8",
    lastmod: latestPostEn,
    alternates: sitemapBlogIndexAlternates(),
  },
  {
    path: "/ja/blog",
    priority: "0.8",
    lastmod: latestPostJa,
    alternates: sitemapBlogIndexAlternates(),
  },
  { path: "/about", priority: "0.5", lastmod: gitLastCommitDate(staticSource["/about"]) },
  { path: "/docs/getting-started", priority: "0.7", lastmod: gitLastCommitDate(staticSource["/docs/getting-started"]) },
  { path: "/docs/claude-skill", priority: "0.7", lastmod: gitLastCommitDate(staticSource["/docs/claude-skill"]) },
  { path: "/docs/musicxml-import", priority: "0.6", lastmod: gitLastCommitDate(staticSource["/docs/musicxml-import"]) },
  { path: "/docs/api-usage", priority: "0.6", lastmod: gitLastCommitDate(staticSource["/docs/api-usage"]) },
  { path: "/docs/api-reference", priority: "0.6", lastmod: gitLastCommitDate(staticSource["/docs/api-reference"]) },
  { path: "/docs/strudel-basics", priority: "0.6", lastmod: gitLastCommitDate(staticSource["/docs/strudel-basics"]) },
  ...ALL_POSTS.map((p) => ({
    path: `/blog/${p.slug}`,
    priority: "0.7",
    lastmod: p.date,
    alternates: sitemapAlternates(p.slug),
  })),
  ...ALL_POSTS_JA.map((p) => ({
    path: `/ja/blog/${p.slug}`,
    priority: "0.7",
    lastmod: p.date,
    alternates: sitemapAlternates(p.slug),
  })),
  ...pieceDetails.map((piece) => ({
    path: `/explore/${piece.id}`,
    priority: "0.6",
    lastmod: piece.updated_at,
  })),
  { path: "/terms", priority: "0.3", lastmod: gitLastCommitDate(staticSource["/terms"]) },
  { path: "/privacy", priority: "0.3", lastmod: gitLastCommitDate(staticSource["/privacy"]) },
];

// Format an ISO date or a Date for <lastmod> (date-only is fine per spec).
function formatLastmod(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries
  .map(({ path, priority, alternates, lastmod }) => {
    const lm = formatLastmod(lastmod);
    return `  <url>
    <loc>${BASE_URL}${path}</loc>${alternates ? "\n" + alternates : ""}${lm ? `\n    <lastmod>${lm}</lastmod>` : ""}
    <priority>${priority}</priority>
  </url>`;
  })
  .join("\n")}

</urlset>
`;

writeFileSync(join(DIST, "sitemap.xml"), sitemapXml);
console.log("Generated sitemap.xml");

// ── RSS Feeds ────────────────────────────────────────────────────────

// English RSS
const rssItems = ALL_POSTS.map(
  (post) => `    <item>
      <title><![CDATA[${post.title}]]></title>
      <link>${BASE_URL}/blog/${post.slug}</link>
      <guid>${BASE_URL}/blog/${post.slug}</guid>
      <pubDate>${new Date(post.date).toUTCString()}</pubDate>
      <description><![CDATA[${post.excerpt}]]></description>
    </item>`,
);

const rssFeed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>StrudelHub Blog</title>
    <link>${BASE_URL}/blog</link>
    <description>Thoughts on music, code, and AI from the StrudelHub team.</description>
    <language>en-us</language>
    <atom:link href="${BASE_URL}/blog/rss.xml" rel="self" type="application/rss+xml" />
${rssItems.join("\n")}
  </channel>
</rss>
`;

mkdirSync(join(DIST, "blog"), { recursive: true });
writeFileSync(join(DIST, "blog", "rss.xml"), rssFeed);
console.log("Generated blog/rss.xml");

// Japanese RSS
if (ALL_POSTS_JA.length > 0) {
  const rssItemsJa = ALL_POSTS_JA.map(
    (post) => `    <item>
      <title><![CDATA[${post.title}]]></title>
      <link>${BASE_URL}/ja/blog/${post.slug}</link>
      <guid>${BASE_URL}/ja/blog/${post.slug}</guid>
      <pubDate>${new Date(post.date).toUTCString()}</pubDate>
      <description><![CDATA[${post.excerpt}]]></description>
    </item>`,
  );

  const rssFeedJa = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>StrudelHub ブログ</title>
    <link>${BASE_URL}/ja/blog</link>
    <description>音楽、コード、AIについてStrudelHubチームの考察。</description>
    <language>ja</language>
    <atom:link href="${BASE_URL}/ja/blog/rss.xml" rel="self" type="application/rss+xml" />
${rssItemsJa.join("\n")}
  </channel>
</rss>
`;

  mkdirSync(join(DIST, "ja", "blog"), { recursive: true });
  writeFileSync(join(DIST, "ja", "blog", "rss.xml"), rssFeedJa);
  console.log("Generated ja/blog/rss.xml");
}
