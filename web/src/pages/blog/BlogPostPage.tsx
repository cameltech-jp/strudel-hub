import { type ReactNode, isValidElement } from "react";
import { useParams, Navigate, Link } from "react-router";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { getPost, slugify } from "@/lib/blog";
import { useBlogLang } from "@/hooks/useBlogLang";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { Calendar, User, Tag } from "lucide-react";

/** Extract plain text from a React node tree (handles nested elements like <code>). */
function nodeToText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join("");
  if (isValidElement(node))
    return nodeToText((node.props as { children?: ReactNode }).children);
  return "";
}

export function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const { lang, blogBase, t } = useBlogLang();
  const post = slug ? getPost(slug, lang) : undefined;
  const blogLabel = lang === "ja" ? "StrudelHub ブログ" : "StrudelHub Blog";
  useDocumentTitle(post ? `${post.title} | ${blogLabel}` : blogLabel);

  if (!post) return <Navigate to={blogBase} replace />;

  return (
    <>
      {post.coverImage && (
        <img
          src={post.coverImage}
          alt={post.title}
          className="mb-8 aspect-[2/1] w-full rounded-xl border border-white/[0.08] object-cover"
        />
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3 text-xs text-white/30">
        <span className="flex items-center gap-1">
          <Calendar className="h-3 w-3" />
          {new Date(post.date).toLocaleDateString(t.dateLocale, {
            year: "numeric",
            month: "long",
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

      <h1 className="mb-8 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        {post.title}
      </h1>

      <div className="blog-markdown">
        <Markdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeHighlight]}
          components={{
            h2: ({ children }) => (
              <h2 id={slugify(nodeToText(children))}>{children}</h2>
            ),
            h3: ({ children }) => (
              <h3 id={slugify(nodeToText(children))}>{children}</h3>
            ),
            a: ({ href, children }) => {
              if (href?.startsWith("/")) {
                return (
                  <Link to={href}>{children}</Link>
                );
              }
              return (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            },
          }}
        >
          {post.body}
        </Markdown>
      </div>
    </>
  );
}
