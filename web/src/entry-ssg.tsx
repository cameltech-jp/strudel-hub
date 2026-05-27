import { renderToString } from "react-dom/server";
import { StaticRouter, Routes, Route, Navigate } from "react-router";
import { AuthProvider } from "@/contexts/AuthContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { setSSGData, clearSSGData } from "@/lib/initial-data";

import { LandingPage } from "@/pages/LandingPage";
import { TermsPage } from "@/pages/TermsPage";
import { PrivacyPage } from "@/pages/PrivacyPage";
import { AboutPage } from "@/pages/AboutPage";
import { ExplorePage } from "@/pages/ExplorePage";
import { PieceDetailPage } from "@/pages/PieceDetailPage";
import { DocsLayout } from "@/components/layout/DocsLayout";
import { GettingStartedPage } from "@/pages/docs/GettingStartedPage";
import { ApiUsagePage } from "@/pages/docs/ApiUsagePage";
import { ApiReferencePage } from "@/pages/docs/ApiReferencePage";
import { ClaudeSkillPage } from "@/pages/docs/ClaudeSkillPage";
import { MusicXmlImportPage } from "@/pages/docs/MusicXmlImportPage";
import { StrudelBasicsPage } from "@/pages/docs/StrudelBasicsPage";
import { BlogLayout } from "@/components/layout/BlogLayout";
import { BlogListPage } from "@/pages/blog/BlogListPage";
import { BlogPostPage } from "@/pages/blog/BlogPostPage";

export { ALL_POSTS, ALL_POSTS_JA, getPostsByLang } from "@/lib/blog";

export function render(url: string, data?: unknown): string {
  setSSGData(data ?? null);
  try {
    return renderToString(
      <StaticRouter location={url}>
        <AuthProvider>
          <TooltipProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/explore/:id" element={<PieceDetailPage />} />
              <Route element={<BlogLayout />}>
                <Route path="/blog" element={<BlogListPage />} />
                <Route path="/blog/:slug" element={<BlogPostPage />} />
              </Route>
              <Route element={<BlogLayout />}>
                <Route path="/ja/blog" element={<BlogListPage />} />
                <Route path="/ja/blog/:slug" element={<BlogPostPage />} />
              </Route>
              <Route element={<DocsLayout />}>
                <Route path="/docs" element={<Navigate to="/docs/getting-started" replace />} />
                <Route path="/docs/getting-started" element={<GettingStartedPage />} />
                <Route path="/docs/api-usage" element={<ApiUsagePage />} />
                <Route path="/docs/api-reference" element={<ApiReferencePage />} />
                <Route path="/docs/claude-skill" element={<ClaudeSkillPage />} />
                <Route path="/docs/musicxml-import" element={<MusicXmlImportPage />} />
                <Route path="/docs/strudel-basics" element={<StrudelBasicsPage />} />
              </Route>
            </Routes>
          </TooltipProvider>
        </AuthProvider>
      </StaticRouter>,
    );
  } finally {
    clearSSGData();
  }
}
