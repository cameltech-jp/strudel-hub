import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DocsLayout } from "@/components/layout/DocsLayout";
import { LoginPage } from "@/pages/LoginPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { ConfirmEmailPage } from "@/pages/ConfirmEmailPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/ResetPasswordPage";
import { SessionView } from "@/pages/SessionView";
import { SessionList } from "@/pages/SessionList";
import { ApiKeysPage } from "@/pages/ApiKeysPage";
import { AccountPage } from "@/pages/AccountPage";
import { LandingPage } from "@/pages/LandingPage";
import { ExplorePage } from "@/pages/ExplorePage";
import { PieceDetailPage } from "@/pages/PieceDetailPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { TermsPage } from "@/pages/TermsPage";
import { PrivacyPage } from "@/pages/PrivacyPage";
import { AboutPage } from "@/pages/AboutPage";
import { GettingStartedPage } from "@/pages/docs/GettingStartedPage";
import { ApiReferencePage } from "@/pages/docs/ApiReferencePage";
import { ClaudeSkillPage } from "@/pages/docs/ClaudeSkillPage";
import { MusicXmlImportPage } from "@/pages/docs/MusicXmlImportPage";
import { StrudelBasicsPage } from "@/pages/docs/StrudelBasicsPage";
import { ApiUsagePage } from "@/pages/docs/ApiUsagePage";
import { BlogLayout } from "@/components/layout/BlogLayout";
import { BlogListPage } from "@/pages/blog/BlogListPage";
import { BlogPostPage } from "@/pages/blog/BlogPostPage";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

export function App() {
  return (
    <>
      <BrowserRouter>
        <AuthProvider>
          <TooltipProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/confirm-email" element={<ConfirmEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route element={<ProtectedRoute />}>
              {/* Dashboard pages — shared sidebar layout */}
              <Route element={<DashboardLayout />}>
                <Route path="/sessions" element={<SessionList />} />
                <Route path="/api-keys" element={<ApiKeysPage />} />
                <Route path="/account" element={<AccountPage />} />
              </Route>
            </Route>
            {/* Session view — accessible by both authenticated and public sessions */}
            <Route path="/sessions/:id" element={<SessionView />} />
            {/* Gallery — public pages */}
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/explore/:id" element={<PieceDetailPage />} />
            {/* Docs — shared sidebar layout */}
            <Route element={<DocsLayout />}>
              <Route path="/docs" element={<Navigate to="/docs/getting-started" replace />} />
              <Route path="/docs/getting-started" element={<GettingStartedPage />} />
              <Route path="/docs/api-usage" element={<ApiUsagePage />} />
              <Route path="/docs/api-reference" element={<ApiReferencePage />} />
              <Route path="/docs/claude-skill" element={<ClaudeSkillPage />} />
              <Route path="/docs/musicxml-import" element={<MusicXmlImportPage />} />
              <Route path="/docs/strudel-basics" element={<StrudelBasicsPage />} />
            </Route>
            {/* Blog — shared sidebar layout */}
            <Route element={<BlogLayout />}>
              <Route path="/blog" element={<BlogListPage />} />
              <Route path="/blog/:slug" element={<BlogPostPage />} />
            </Route>
            {/* Blog — Japanese */}
            <Route element={<BlogLayout />}>
              <Route path="/ja/blog" element={<BlogListPage />} />
              <Route path="/ja/blog/:slug" element={<BlogPostPage />} />
            </Route>
            {/* Legal */}
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/about" element={<AboutPage />} />
            {/* Catch-all */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          </TooltipProvider>
        </AuthProvider>
      </BrowserRouter>
      <Toaster />
    </>
  );
}
