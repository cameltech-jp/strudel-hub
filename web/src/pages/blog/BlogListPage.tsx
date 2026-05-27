import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router";
import { getPostsByLang } from "@/lib/blog";
import { useBlogLang } from "@/hooks/useBlogLang";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { Calendar, User, Tag } from "lucide-react";

const PAGE_SIZE = 10;

export function BlogListPage() {
  const [params] = useSearchParams();
  const activeTag = params.get("tag");
  const [page, setPage] = useState(1);
  const { lang, blogBase, t } = useBlogLang();
  useDocumentTitle(lang === "ja" ? "ブログ | StrudelHub" : "Blog | StrudelHub");

  // Reset to page 1 when tag filter changes
  useEffect(() => setPage(1), [activeTag]);

  const allPosts = getPostsByLang(lang);
  const filtered = activeTag
    ? allPosts.filter((p) => p.tags.includes(activeTag))
    : allPosts;

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const posts = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        {t.blogTitle}
      </h1>
      <p className="mb-10 text-base text-white/40">
        {activeTag ? t.postsTagged(activeTag) : t.blogSubtitle}
      </p>

      {posts.length === 0 && (
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-6 py-10 text-center">
          <p className="text-white/40">{t.noPostsFound}</p>
          <Link
            to={blogBase}
            className="mt-3 inline-block text-sm text-[oklch(0.541_0.281_293)] hover:underline"
          >
            {t.viewAllPosts}
          </Link>
        </div>
      )}

      <div className="space-y-10">
        {posts.map((post) => (
          <article
            key={post.slug}
            className="group"
          >
            {post.coverImage && (
              <Link to={`${blogBase}/${post.slug}`}>
                <img
                  src={post.coverImage}
                  alt={post.title}
                  className="mb-4 aspect-[2/1] w-full rounded-xl border border-white/[0.08] object-cover transition-opacity duration-200 group-hover:opacity-90"
                />
              </Link>
            )}

            <div className="mb-2 flex flex-wrap items-center gap-3 text-xs text-white/30">
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {new Date(post.date).toLocaleDateString(t.dateLocale, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </span>
              <span className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {post.author}
              </span>
              {post.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`${blogBase}?tag=${encodeURIComponent(tag)}`}
                  className="flex items-center gap-1 transition-colors hover:text-white/60"
                >
                  <Tag className="h-3 w-3" />
                  {tag}
                </Link>
              ))}
            </div>

            <h2 className="mb-2 text-xl font-semibold text-white transition-colors group-hover:text-white/80">
              <Link to={`${blogBase}/${post.slug}`}>{post.title}</Link>
            </h2>

            <p className="mb-3 text-white/50">{post.excerpt}</p>

            <Link
              to={`${blogBase}/${post.slug}`}
              className="text-sm text-[oklch(0.541_0.281_293)] hover:underline"
            >
              {t.readMore} &rarr;
            </Link>
          </article>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-10 flex justify-center gap-2">
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((p) => {
              if (totalPages <= 7) return true;
              if (p === 1 || p === totalPages) return true;
              return Math.abs(p - page) <= 1;
            })
            .reduce<(number | "ellipsis")[]>((acc, p, i, arr) => {
              if (i > 0 && p - (arr[i - 1] as number) > 1)
                acc.push("ellipsis");
              acc.push(p);
              return acc;
            }, [])
            .map((p, i) =>
              p === "ellipsis" ? (
                <span
                  key={`e${i}`}
                  className="px-2 py-1.5 text-sm text-white/20"
                >
                  ...
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-200 ${
                    page === p
                      ? "border border-[oklch(0.541_0.281_293_/_30%)] bg-[oklch(0.541_0.281_293_/_20%)] text-[oklch(0.541_0.281_293)]"
                      : "text-white/40 hover:bg-white/[0.05] hover:text-white/60"
                  }`}
                >
                  {p}
                </button>
              ),
            )}
        </div>
      )}
    </>
  );
}
