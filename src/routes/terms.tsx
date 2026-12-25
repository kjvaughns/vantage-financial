import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage } from "@/components/vantage/legal/legal-page";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — Vantage Financial" },
      { name: "description", content: "Terms for using Vantage Financial's website, applications, text messages and agent portal." },
      { property: "og:title", content: "Terms of Service — Vantage Financial" },
      { property: "og:description", content: "Terms for using Vantage Financial's website, applications and agent portal." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="December 25, 2026">
      <section>
        <p>These terms apply when you use vantage-financial.net, submit an application, book an interview or orientation, or use the Vantage agent portal. By using them you agree to these terms.</p>
      </section>
      <section>
        <h2>Applications and opportunities</h2>
        <p>Applying does not guarantee an interview, contract or income. Vantage agents are independent contractors, not employees. Any earnings, commission or override figures we share are examples or estimates, not promises; results depend on your effort, licensing, carrier appointments and market conditions. You must hold the required state life insurance license before selling insurance.</p>
      </section>
      <section>
        <h2>Your information</h2>
        <p>You agree that the information you give us is accurate and yours to share. How we handle it is explained in our <Link to="/privacy">Privacy Policy</Link>.</p>
      </section>
      <section>
        <h2>Communication consent</h2>
        <ul>
          <li><strong>Program:</strong> Vantage Financial recruiting communications by phone, text and email — application updates, interview and orientation confirmations and reminders, rescheduling, licensing progress and onboarding next steps.</li>
          <li><strong>Opt in:</strong> check the optional communication consent box on our application. Consent is not required to apply.</li>
          <li><strong>Frequency:</strong> varies, typically 3–5 messages per booked event.</li>
          <li><strong>Cost:</strong> message and data rates may apply.</li>
          <li><strong>Opt out:</strong> reply STOP at any time. You'll get one confirmation and no further texts.</li>
          <li><strong>Help:</strong> reply HELP or email support@vantage-financial.net.</li>
          <li>Carriers are not liable for delayed or undelivered messages.</li>
        </ul>
      </section>
      <section>
        <h2>Portal accounts</h2>
        <p>Keep your sign-in private and don't share access, training materials, scripts, recordings, leads or dialer credentials. Training content, scripts and materials belong to Vantage and are for your use as a Vantage agent only. We may suspend or close accounts that misuse the portal or when an agent leaves Vantage.</p>
      </section>
      <section>
        <h2>Training and AI tools</h2>
        <p>Practice roleplays use fictional clients, and AI feedback on calls and homework is guidance only. Always follow carrier rules, state regulations and compliance requirements in real sales.</p>
      </section>
      <section>
        <h2>Acceptable use</h2>
        <p>Don't misuse the site, try to access other people's information, interfere with its operation, or use it for anything unlawful.</p>
      </section>
      <section>
        <h2>Disclaimers and liability</h2>
        <p>The site and portal are provided "as is". To the extent allowed by law, Vantage is not liable for indirect or consequential damages arising from your use of them.</p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>We may update these terms. Continuing to use the site after changes means you accept them.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions? Email <a href="mailto:support@vantage-financial.net">support@vantage-financial.net</a>.</p>
      </section>
    </LegalPage>
  );
}
