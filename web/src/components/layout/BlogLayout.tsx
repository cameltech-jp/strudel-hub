import { Link, Outlet, useLocation, useParams } from "react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { getPostsByLang, getAllTags, getPost, hasTranslation } from "@/lib/blog";
import { useBlogLang } from "@/hooks/useBlogLang";
import { Tag, Clock, Globe } from "lucide-react";

function LanguageSwitcher() {
  const { slug } = useParams();
  const { pathname } = useLocation();
  const { lang, t } = useBlogLang();

  // Compute the target path in the other language
  let targetPath: string;
  if (slug && hasTranslation(slug, lang === "en" ? "ja" : "en")) {
    targetPath = t.switchLangPath(pathname);
  } else {
    // No translation for this post — link to the other locale's blog index
    targetPath = lang === "en" ? "/ja/blog" : "/blog";
  }

  return (
    <div className="flex items-center gap-2">
      <Globe className="h-3.5 w-3.5 text-white/25" />
      <Link
        to={targetPath}
        className="text-sm text-white/40 transition-colors hover:text-white/70"
      >
        {t.switchLangLabel}
      </Link>
    </div>
  );
}

export function BlogLayout() {
  const { search } = useLocation();
  const { slug } = useParams();
  const { lang, blogBase, t } = useBlogLang();
  const isPostPage = Boolean(slug);
  const post = slug ? getPost(slug, lang) : undefined;
  const activeTag = new URLSearchParams(search).get("tag");
  const allPosts = getPostsByLang(lang);
  const tags = getAllTags(lang);

  return (
    <PublicLayout>
      <main className="relative z-10 mx-auto flex max-w-6xl gap-10 px-6 pb-20 pt-8 sm:px-10">
        {/* ── Sidebar (desktop) ── */}
        <aside className="hidden lg:block w-56 shrink-0">
          <nav className="sticky top-8 space-y-6">
            {isPostPage && post ? (
              <>
                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-white/25">
                    {t.onThisPage}
                  </p>
                  <div className="space-y-0.5">
                    {post.headings.map((h) => (
                      <a
                        key={h.id}
                        href={`#${h.id}`}
                        className={`block rounded-lg py-1.5 text-sm transition-colors duration-150 hover:text-white/70 ${
                          h.level === 2
                            ? "px-3 text-white/40"
                            : "pl-6 pr-3 text-xs text-white/30"
                        }`}
                      >
                        {h.text}
                      </a>
                    ))}
                  </div>
                </div>
                <div>
                  <Link
                    to={blogBase}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-white/40 transition-colors duration-150 hover:text-white/70"
                  >
                    &larr; {t.allPosts}
                  </Link>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-white/25">
                    <Tag className="h-3 w-3" /> {t.tags}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Link
                      to={blogBase}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors duration-150 ${
                        !activeTag
                          ? "border-white/[0.15] bg-white/[0.06] font-medium text-white"
                          : "border-white/[0.08] bg-white/[0.03] text-white/40 hover:text-white/70"
                      }`}
                    >
                      {t.all}
                    </Link>
                    {tags.map((tag) => (
                      <Link
                        key={tag}
                        to={`${blogBase}?tag=${encodeURIComponent(tag)}`}
                        className={`rounded-lg border px-2.5 py-1 text-xs transition-colors duration-150 ${
                          activeTag === tag
                            ? "border-white/[0.15] bg-white/[0.06] font-medium text-white"
                            : "border-white/[0.08] bg-white/[0.03] text-white/40 hover:text-white/70"
                        }`}
                      >
                        {tag}
                      </Link>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-white/25">
                    <Clock className="h-3 w-3" /> {t.recent}
                  </p>
                  <div className="space-y-1">
                    {allPosts.slice(0, 5).map((p) => (
                      <Link
                        key={p.slug}
                        to={`${blogBase}/${p.slug}`}
                        className="block rounded-lg px-3 py-2 text-sm text-white/40 transition-colors duration-150 hover:text-white/70"
                      >
                        {p.title}
                      </Link>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Language switcher */}
            <div className="border-t border-white/[0.06] pt-4">
              <LanguageSwitcher />
            </div>
          </nav>
        </aside>

        {/* ── Page content ── */}
        <div className="min-w-0 flex-1">
          {/* Mobile tags — listing only */}
          {!isPostPage && (
            <div className="mb-8 flex flex-wrap gap-2 lg:hidden">
              <Link
                to={blogBase}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  !activeTag
                    ? "border-white/[0.15] bg-white/[0.06] text-white"
                    : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:text-white/80"
                }`}
              >
                {t.all}
              </Link>
              {tags.map((tag) => (
                <Link
                  key={tag}
                  to={`${blogBase}?tag=${encodeURIComponent(tag)}`}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeTag === tag
                      ? "border-white/[0.15] bg-white/[0.06] text-white"
                      : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:text-white/80"
                  }`}
                >
                  <Tag className="h-3 w-3" />
                  {tag}
                </Link>
              ))}
            </div>
          )}

          <div className="text-[15px] leading-relaxed text-white/60">
            <Outlet />
          </div>

          {/* Mobile language switcher */}
          <div className="mt-10 border-t border-white/[0.06] pt-4 lg:hidden">
            <LanguageSwitcher />
          </div>
        </div>
      </main>
    </PublicLayout>
  );
}
