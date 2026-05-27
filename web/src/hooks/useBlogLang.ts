import { useLocation } from "react-router";
import {
  type BlogLang,
  type BlogStrings,
  blogTranslations,
} from "@/lib/blog-i18n";

interface BlogLangResult {
  lang: BlogLang;
  blogBase: string;
  t: BlogStrings;
}

export function useBlogLang(): BlogLangResult {
  const { pathname } = useLocation();
  const lang: BlogLang = pathname.startsWith("/ja/blog") ? "ja" : "en";
  const blogBase = lang === "ja" ? "/ja/blog" : "/blog";
  return { lang, blogBase, t: blogTranslations[lang] };
}
