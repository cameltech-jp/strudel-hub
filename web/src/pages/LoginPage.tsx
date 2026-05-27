import { useState, useCallback } from "react";
import { useNavigate, useSearchParams, Navigate, Link } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { resendConfirmation } from "@/lib/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { Loader2, LogIn, Mail } from "lucide-react";

export function LoginPage() {
  useDocumentTitle("Log In | StrudelHub");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, user } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [resendEmail, setResendEmail] = useState("");
  const [resendSent, setResendSent] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");
      setLoading(true);
      try {
        await login(email, password);
        const next = searchParams.get("next") || "/sessions";
        navigate(next, { replace: true });
      } catch (err) {
        const e = err as Error & { unconfirmed?: boolean; email?: string };
        if (e.unconfirmed && e.email) {
          setShowResend(true);
          setResendEmail(e.email);
          setResendSent(false);
          setError("");
        } else {
          setShowResend(false);
          setError(err instanceof Error ? err.message : "Login failed");
        }
      } finally {
        setLoading(false);
      }
    },
    [email, password, login, navigate, searchParams],
  );

  const handleResend = useCallback(async () => {
    setResending(true);
    try {
      await resendConfirmation(resendEmail);
      setResendSent(true);
    } finally {
      setResending(false);
    }
  }, [resendEmail]);

  // If already logged in, redirect (after all hooks)
  if (user) {
    return <Navigate to={searchParams.get("next") || "/sessions"} replace />;
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-gray-900">
            Sign in
          </h2>
          <p className="text-sm text-gray-500">
            Enter your credentials to continue
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="email"
              className="text-sm font-medium text-gray-700"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 outline-none transition-colors focus:border-[oklch(0.541_0.281_293)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_30%)]"
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="password"
              className="text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 outline-none transition-colors focus:border-[oklch(0.541_0.281_293)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_30%)]"
              placeholder="Enter your password"
            />
          </div>

          <div className="flex justify-end -mt-2">
            <Link
              to="/forgot-password"
              className="text-xs text-gray-400 hover:text-[oklch(0.541_0.281_293)] transition-colors"
            >
              Forgot password?
            </Link>
          </div>

          {showResend && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
              <div className="flex items-start gap-2">
                <Mail className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <div className="space-y-1.5">
                  <p className="text-amber-800 font-medium">Email not confirmed</p>
                  {resendSent ? (
                    <p className="text-amber-700">Confirmation email sent! Check your inbox.</p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={resending}
                      className="text-[oklch(0.541_0.281_293)] hover:underline font-medium"
                    >
                      {resending ? "Sending..." : "Resend confirmation email"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-600">
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="glow-primary glow-primary-hover w-full h-11 text-sm font-semibold transition-all duration-200 hover:scale-[1.01] active:scale-[0.99]"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                Sign in
              </>
            )}
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-3 text-gray-400">or</span>
          </div>
        </div>

        <p className="text-center text-sm text-gray-500">
          Don't have an account?{" "}
          <Link
            to="/register"
            className="text-[oklch(0.541_0.281_293)] hover:underline font-medium"
          >
            Create account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
