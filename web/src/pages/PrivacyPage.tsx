import { PublicLayout } from "@/components/layout/PublicLayout";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function PrivacyPage() {
  useDocumentTitle("Privacy Policy | StrudelHub");
  return (
    <PublicLayout>
      <main className="relative z-10 mx-auto max-w-3xl px-6 pb-20 pt-8 sm:px-10">
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mb-10 text-sm text-white/30">
          Last updated: April 6, 2026
        </p>

        <div className="space-y-8 text-[15px] leading-relaxed text-white/60">
          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              1. Information We Collect
            </h2>
            <p className="mb-3">
              We collect the following types of information when you use
              StrudelHub:
            </p>
            <h3 className="mb-2 text-sm font-semibold text-white/70">
              Account Information
            </h3>
            <ul className="mb-3 list-disc space-y-1 pl-5">
              <li>Email address (required for registration)</li>
              <li>Username (chosen by you)</li>
              <li>Profile avatar (if uploaded)</li>
            </ul>
            <h3 className="mb-2 text-sm font-semibold text-white/70">
              Usage Data
            </h3>
            <ul className="list-disc space-y-1 pl-5">
              <li>Sessions you create and the code within them</li>
              <li>Published pieces and associated metadata</li>
              <li>API key usage timestamps</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              2. How We Use Your Information
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-white/70">Account management:</strong>{" "}
                To create and maintain your account, authenticate your identity,
                and provide access to your sessions.
              </li>
              <li>
                <strong className="text-white/70">Service delivery:</strong> To
                operate the real-time collaborative features, store your code and
                sessions, and enable content sharing.
              </li>
              <li>
                <strong className="text-white/70">Communications:</strong> To
                send account confirmation emails, password reset emails, and
                important service notifications.
              </li>
              <li>
                <strong className="text-white/70">Improvement:</strong> To
                understand how the Service is used and to improve its features
                and performance.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              3. Cookies and Authentication
            </h2>
            <p>
              We use a secure, HTTP-only session cookie to authenticate your
              browser sessions. This cookie is essential for the Service to
              function and is not used for tracking or advertising purposes. No
              third-party tracking cookies are used.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              4. Data Storage and Security
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>Your data is stored securely on managed cloud infrastructure.</li>
              <li>Passwords are securely hashed and never stored in plain text.</li>
              <li>
                API keys are stored as one-way hashes — the raw key is shown
                only once at creation time.
              </li>
              <li>
                All communications between your browser and our servers are
                encrypted via HTTPS.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              5. Data Retention
            </h2>
            <p>
              Your account data and sessions are retained as long as your
              account is active. If you delete a session, it and all its version
              history are permanently removed. Account deletion can be requested
              by contacting us.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              6. Your Rights
            </h2>
            <p>You have the right to:</p>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>Access the personal data we hold about you.</li>
              <li>
                Request correction of inaccurate data (via account settings).
              </li>
              <li>Request deletion of your account and associated data.</li>
              <li>Export your session data.</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              7. Children's Privacy
            </h2>
            <p>
              The Service is not directed to children under 13. We do not
              knowingly collect personal information from children under 13. If
              you believe a child has provided us with personal information,
              please contact us.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              8. Changes to This Policy
            </h2>
            <p>
              We may update this Privacy Policy from time to time. We will
              notify registered users of significant changes via email. The
              "Last updated" date at the top indicates the latest revision.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              10. Contact
            </h2>
            <p>
              For privacy-related inquiries, please contact us at{" "}
              <a
                href="mailto:info@cameltech.jp"
                className="text-[oklch(0.541_0.281_293)] hover:underline"
              >
                info@cameltech.jp
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </PublicLayout>
  );
}
