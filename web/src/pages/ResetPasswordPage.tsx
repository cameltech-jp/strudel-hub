import { useState, useCallback, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { resetPassword } from "@/lib/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { Loader2, KeyRound, CheckCircle2 } from "lucide-react";

export function ResetPasswordPage() {
  useDocumentTitle("Reset Password | StrudelHub");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const token = searchParams.get("token") ?? "";

  useEffect(() => {
    if (!token) {
      setError("No reset token provided");
    }
  }, [token]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");

      if (newPassword.length < 8) {
        setError("Password must be at least 8 characters");
        return;
      }
      if (newPassword !== confirmPassword) {
        setError("Passwords do not match");
        return;
      }

      setLoading(true);
      try {
        await resetPassword(token, newPassword);
        setSuccess(true);
        setTimeout(() => navigate("/login", { replace: true }), 2000);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Password reset failed");
      } finally {
        setLoading(false);
      }
    },
    [token, newPassword, confirmPassword, navigate],
  );

  const inputClassName =
    "w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 outline-none transition-colors focus:border-[oklch(0.541_0.281_293)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_30%)]";

  return (
    <AuthLayout>
      {success ? (
        <div className="space-y-6">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight text-gray-900">
                Password updated
              </h2>
              <p className="text-sm text-gray-500 leading-relaxed">
                Your password has been reset. Redirecting to sign in...
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight text-gray-900">
              Set new password
            </h2>
            <p className="text-sm text-gray-500">
              Enter your new password below
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="newPassword"
                className="text-sm font-medium text-gray-700"
              >
                New password
              </label>
              <input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputClassName}
                placeholder="At least 8 characters"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="confirmPassword"
                className="text-sm font-medium text-gray-700"
              >
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputClassName}
                placeholder="Repeat your password"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-600">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading || !token}
              className="glow-primary glow-primary-hover w-full h-11 text-sm font-semibold transition-all duration-200 hover:scale-[1.01] active:scale-[0.99]"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  Reset password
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
