import { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate, Link } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { confirmEmail } from "@/lib/api";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

export function ConfirmEmailPage() {
  useDocumentTitle("Confirm Email | StrudelHub");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refresh } = useAuth();

  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading",
  );
  const [error, setError] = useState("");
  const calledRef = useRef(false);

  useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;

    const token = searchParams.get("token");
    if (!token) {
      setError("No confirmation token provided");
      setStatus("error");
      return;
    }

    confirmEmail(token)
      .then(async () => {
        setStatus("success");
        await refresh();
        setTimeout(() => navigate("/sessions", { replace: true }), 1500);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Confirmation failed",
        );
        setStatus("error");
      });
  }, [searchParams, refresh, navigate]);

  return (
    <div className="landing-gradient flex min-h-dvh items-center justify-center">
      <div className="w-full max-w-sm mx-auto px-6">
        <div
          className="rounded-xl border p-8 text-center space-y-4"
          style={{
            background: "oklch(1 0 0 / 3%)",
            borderColor: "oklch(1 0 0 / 8%)",
          }}
        >
          {status === "loading" && (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-[oklch(0.541_0.281_293)] mx-auto" />
              <p className="text-white/60 text-sm">
                Confirming your email...
              </p>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle2 className="h-10 w-10 text-[oklch(0.723_0.219_149)] mx-auto" />
              <div className="space-y-1">
                <p className="text-white font-semibold">Email confirmed!</p>
                <p className="text-white/50 text-sm">
                  Redirecting to your dashboard...
                </p>
              </div>
            </>
          )}

          {status === "error" && (
            <>
              <XCircle className="h-10 w-10 text-[oklch(0.704_0.191_22)] mx-auto" />
              <div className="space-y-1">
                <p className="text-white font-semibold">
                  Confirmation failed
                </p>
                <p className="text-white/50 text-sm">{error}</p>
              </div>
              <Link
                to="/login"
                className="inline-block mt-2 text-sm text-[oklch(0.541_0.281_293)] hover:underline"
              >
                Back to sign in
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
