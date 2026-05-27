import { PublicLayout } from "@/components/layout/PublicLayout";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function TermsPage() {
  useDocumentTitle("Terms of Service | StrudelHub");
  return (
    <PublicLayout>
      <main className="relative z-10 mx-auto max-w-3xl px-6 pb-20 pt-8 sm:px-10">
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Terms of Service
        </h1>
        <p className="mb-10 text-sm text-white/30">
          Last updated: April 6, 2026
        </p>

        <div className="space-y-8 text-[15px] leading-relaxed text-white/60">
          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing or using StrudelHub ("the Service"), you agree to be
              bound by these Terms of Service. If you do not agree to these
              terms, please do not use the Service.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              2. Description of Service
            </h2>
            <p>
              StrudelHub is a platform that
              allows users to create, share, and discover music patterns using
              the Strudel live-coding language. The Service includes a web
              application, REST API, and real-time streaming capabilities.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              3. User Accounts
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                You must provide a valid email address to create an account.
              </li>
              <li>
                You are responsible for maintaining the security of your account
                credentials and API keys.
              </li>
              <li>
                You must not share your API keys with unauthorized parties.
              </li>
              <li>
                We reserve the right to suspend or terminate accounts that
                violate these terms.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              4. User Content
            </h2>
            <p className="mb-2">
              You retain ownership of the code and content you create using the
              Service. By publishing content on StrudelHub, you grant us a
              non-exclusive, worldwide license to display and distribute that
              content within the Service.
            </p>
            <p>You agree not to upload or share content that:</p>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>Violates any applicable law or regulation.</li>
              <li>Infringes on the intellectual property rights of others.</li>
              <li>
                Contains malicious code or attempts to exploit the Service.
              </li>
              <li>Is abusive, harassing, or harmful to other users.</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              5. API Usage
            </h2>
            <p>
              Access to the StrudelHub API is provided through per-user API
              keys. You agree to use the API responsibly and not to exceed
              reasonable usage limits. We reserve the right to rate-limit or
              revoke API access for abusive usage patterns.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              6. Intellectual Property
            </h2>
            <p>
              StrudelHub is open-source software licensed under the{" "}
              <a
                href="https://www.gnu.org/licenses/agpl-3.0.html"
                target="_blank"
                rel="noopener noreferrer"
                className="text-violet-400 hover:text-violet-300 underline"
              >
                GNU Affero General Public License v3.0 (AGPL-3.0)
              </a>
              , following the same license as the{" "}
              <a
                href="https://strudel.cc"
                target="_blank"
                rel="noopener noreferrer"
                className="text-violet-400 hover:text-violet-300 underline"
              >
                Strudel
              </a>{" "}
              live-coding language on which it is built. This means you may use,
              modify, and distribute StrudelHub provided that any derivative work
              is licensed under the same or a compatible open-source license and
              that source code is made available with any public deployment. The
              design and branding of StrudelHub remain the property of the
              StrudelHub team.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              7. Disclaimer of Warranties
            </h2>
            <p>
              The Service is provided "as is" without warranties of any kind,
              either express or implied. We do not guarantee that the Service
              will be uninterrupted, error-free, or free from harmful
              components.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              8. Limitation of Liability
            </h2>
            <p>
              To the maximum extent permitted by law, StrudelHub shall not be
              liable for any indirect, incidental, special, or consequential
              damages arising from your use of the Service.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              9. Changes to Terms
            </h2>
            <p>
              We may update these terms from time to time. We will notify
              registered users of significant changes via email. Continued use
              of the Service after changes constitutes acceptance of the updated
              terms.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white/80">
              10. Contact
            </h2>
            <p>
              If you have questions about these terms, please contact us at{" "}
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
