export type BlogLang = "en" | "ja";

export interface BlogStrings {
  blogTitle: string;
  blogSubtitle: string;
  postsTagged: (tag: string) => string;
  noPostsFound: string;
  viewAllPosts: string;
  readMore: string;
  onThisPage: string;
  allPosts: string;
  tags: string;
  recent: string;
  all: string;
  dateLocale: string;
  switchLangLabel: string;
  switchLangPath: (currentPath: string) => string;
}

function toJaPath(path: string): string {
  return `/ja${path}`;
}

function toEnPath(path: string): string {
  return path.replace(/^\/ja/, "");
}

const en: BlogStrings = {
  blogTitle: "Blog",
  blogSubtitle: "Thoughts on music, code, and AI.",
  postsTagged: (tag) => `Posts tagged "${tag}"`,
  noPostsFound: "No posts found for this tag.",
  viewAllPosts: "View all posts",
  readMore: "Read more",
  onThisPage: "On this page",
  allPosts: "All posts",
  tags: "Tags",
  recent: "Recent",
  all: "All",
  dateLocale: "en-US",
  switchLangLabel: "日本語",
  switchLangPath: toJaPath,
};

const ja: BlogStrings = {
  blogTitle: "ブログ",
  blogSubtitle: "音楽、コード、AIについての考察。",
  postsTagged: (tag) => `「${tag}」タグの記事`,
  noPostsFound: "このタグの記事はありません。",
  viewAllPosts: "すべての記事を見る",
  readMore: "続きを読む",
  onThisPage: "目次",
  allPosts: "すべての記事",
  tags: "タグ",
  recent: "最近の記事",
  all: "すべて",
  dateLocale: "ja-JP",
  switchLangLabel: "English",
  switchLangPath: toEnPath,
};

export const blogTranslations: Record<BlogLang, BlogStrings> = { en, ja };
