import type { BlogLang } from "@/lib/blog-i18n";

// Eagerly import all post files as raw strings at bundle time.
// Works identically in both browser and SSR build contexts.
// Single glob captures both *.md and *.ja.md — partitioned below.
const allRaw = import.meta.glob("../content/posts/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export interface PostMeta {
  title: string;
  slug: string;
  date: string;
  author: string;
  tags: string[];
  excerpt: string;
  coverImage?: string;
}

export interface TocEntry {
  level: number;
  text: string;
  id: string;
}

export interface Post extends PostMeta {
  body: string;
  headings: TocEntry[];
}

/** Parse YAML frontmatter from a raw markdown string. */
function parseFrontmatter(raw: string): { meta: PostMeta; body: string } {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error("Missing frontmatter in blog post");
  const fm = match[1];
  const body = match[2].trimStart();

  function scalar(key: string): string {
    // Double-quoted value (allows apostrophes inside)
    const dq = fm.match(new RegExp(`^${key}:\\s*"([^"\\n]*)"\\s*$`, "m"));
    if (dq) return dq[1].trim();
    // Single-quoted value
    const sq = fm.match(new RegExp(`^${key}:\\s*'([^'\\n]*)'\\s*$`, "m"));
    if (sq) return sq[1].trim();
    // Unquoted value
    const uq = fm.match(new RegExp(`^${key}:\\s*([^\\n]+?)\\s*$`, "m"));
    return uq ? uq[1].trim() : "";
  }

  function list(key: string): string[] {
    const inline = fm.match(new RegExp(`^${key}:\\s*\\[([^\\]]+)\\]`, "m"));
    if (inline) return inline[1].split(",").map((s) => s.trim().replace(/['"]/g, ""));
    return [];
  }

  return {
    meta: {
      title: scalar("title"),
      slug: scalar("slug"),
      date: scalar("date"),
      author: scalar("author"),
      tags: list("tags"),
      excerpt: scalar("excerpt"),
      coverImage: scalar("coverImage") || undefined,
    },
    body,
  };
}

/** Convert heading text to a URL-safe anchor ID (supports CJK). */
export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");
}

/** Extract headings from markdown for table of contents. */
function extractHeadings(body: string): TocEntry[] {
  return [...body.matchAll(/^(#{2,3})\s+(.+)$/gm)].map((m) => ({
    level: m[1].length,
    text: m[2].trim(),
    id: slugify(m[2]),
  }));
}

function buildPosts(raw: Record<string, string>): Post[] {
  return Object.values(raw)
    .map((content) => {
      const { meta, body } = parseFrontmatter(content);
      return { ...meta, body, headings: extractHeadings(body) };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

// Partition: the *.md glob also catches *.ja.md, so split by suffix.
const enRaw: Record<string, string> = {};
const jaRaw: Record<string, string> = {};
for (const [path, content] of Object.entries(allRaw)) {
  if (path.endsWith(".ja.md")) jaRaw[path] = content;
  else enRaw[path] = content;
}

// Build sorted post lists once at module evaluation time.
export const ALL_POSTS: Post[] = buildPosts(enRaw);
export const ALL_POSTS_JA: Post[] = buildPosts(jaRaw);

const postsByLang: Record<BlogLang, Post[]> = {
  en: ALL_POSTS,
  ja: ALL_POSTS_JA,
};

export function getPostsByLang(lang: BlogLang): Post[] {
  return postsByLang[lang];
}

export function getPost(slug: string, lang: BlogLang = "en"): Post | undefined {
  return postsByLang[lang].find((p) => p.slug === slug);
}

export function getAllTags(lang: BlogLang = "en"): string[] {
  return [...new Set(postsByLang[lang].flatMap((p) => p.tags))].sort();
}

export function hasTranslation(slug: string, lang: BlogLang): boolean {
  return postsByLang[lang].some((p) => p.slug === slug);
}
