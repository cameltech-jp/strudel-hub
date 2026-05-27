import { useState, useCallback } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { forgotPassword } from "@/lib/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { Loader2, Mail, KeyRound } from "lucide-react";

export function ForgotPasswordPage() {
  useDocumentTitle("Forgot Password | StrudelHub");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      try {
        await forgotPassword(email);
      } finally {
        setSent(true);
        setLoading(false);
      }
    },
    [email],
  );

  const inputClassName =
    "w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 outline-none transition-colors focus:border-[oklch(0.541_0.281_293)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_30%)]";

  return (
    <AuthLayout>
      {sent ? (
        <div className="space-y-6">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200">
              <Mail className="w-6 h-6 text-emerald-600" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight text-gray-900">
                Check your email
              </h2>
              <p className="text-sm text-gray-500 leading-relaxed">
                If an account exists for{" "}
                <span className="font-medium text-gray-700">{email}</span>, we
                sent a password reset link. The link expires in 1 hour.
              </p>
            </div>
          </div>
          <p className="text-center text-sm text-gray-400">
            <Link
              to="/login"
              className="text-[oklch(0.541_0.281_293)] hover:underline font-medium"
            >
              Back to sign in
            </Link>
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight text-gray-900">
              Reset password
            </h2>
            <p className="text-sm text-gray-500">
              Enter your email and we'll send you a reset link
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
                className={inputClassName}
                placeholder="you@example.com"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="glow-primary glow-primary-hover w-full h-11 text-sm font-semibold transition-all duration-200 hover:scale-[1.01] active:scale-[0.99]"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  Send reset link
                </>
              )}
            </Button>
          </form>

          <p className="text-center text-sm text-gray-500">
            <Link
              to="/login"
              className="text-[oklch(0.541_0.281_293)] hover:underline font-medium"
            >
              Back to sign in
            </Link>
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
