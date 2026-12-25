import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vantage/legal/legal-page";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Vantage Financial" },
      { name: "description", content: "How Vantage Financial collects, uses and protects your information, including communication consent." },
      { property: "og:title", content: "Privacy Policy — Vantage Financial" },
      { property: "og:description", content: "How Vantage Financial collects, uses and protects your information." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 25, 2026">
      <section>
        <p>Vantage Financial ("Vantage", "we", "us") runs vantage-financial.net, our recruiting pages, applications and the agent portal. This policy explains what we collect, why, and the choices you have.</p>
      </section>
      <section>
        <h2>Information we collect</h2>
        <ul>
          <li><strong>Application details:</strong> name, email, mobile number, state, licensing status, experience, how you heard about us and your answers to application questions.</li>
          <li><strong>Interview bookings:</strong> the time you choose and booking details, handled through our scheduling provider (Cal.com).</li>
          <li><strong>Portal accounts:</strong> sign-in details, profile, licensing and contracting information, onboarding and training progress, quiz results, homework and practice recordings with their transcripts.</li>
          <li><strong>Messages:</strong> emails and text messages we send you and your replies.</li>
          <li><strong>Site usage:</strong> described under "Analytics and cookies" below.</li>
        </ul>
      </section>
      <section>
        <h2>How we use it</h2>
        <ul>
          <li>Review applications, schedule interviews and orientations, and send confirmations and reminders.</li>
          <li>Guide you through licensing, contracting, onboarding and training.</li>
          <li>Run the agent portal, including training reviews, AI-powered practice and call coaching.</li>
          <li>Measure and improve our site and recruiting ads.</li>
        </ul>
        <p>We do not sell your personal information.</p>
      </section>
      <section>
        <h2>Calls, texts and email</h2>
        <p>If you check the optional communication consent box on our application, you agree to receive calls, text messages and emails about your application, interview and orientation confirmations and reminders, rescheduling, licensing progress and onboarding next steps. Consent is not required to apply. Message frequency varies, typically 3–5 messages per booked event. Message and data rates may apply. Reply <strong>STOP</strong> to opt out of texts at any time or <strong>HELP</strong> for help.</p>
        <p>Mobile numbers and SMS opt-in consent are never shared with or sold to third parties or affiliates for their marketing purposes. Text messaging originator opt-in data and consent will not be shared with any third parties.</p>
      </section>
      <section>
        <h2>Who we share it with</h2>
        <p>We share information only with service providers that help us run Vantage, and only for that purpose:</p>
        <ul>
          <li>Hosting, database and sign-in providers that store your account and application data.</li>
          <li>Cal.com for interview and orientation scheduling.</li>
          <li>Email and SMS providers (including Twilio) to deliver messages.</li>
          <li>AI and transcription providers (such as OpenAI, AssemblyAI and ElevenLabs) to transcribe and grade training recordings and run practice roleplays.</li>
          <li>Google (Drive and Sheets) for training media.</li>
          <li>Insurance carriers, contracting platforms and your upline when needed to contract you as an agent.</li>
          <li>Meta, as described below.</li>
        </ul>
        <p>We may also disclose information when required by law.</p>
      </section>
      <section>
        <h2>Analytics and cookies</h2>
        <p><strong>Meta Pixel.</strong> Our pages load the Meta (Facebook) Pixel, which uses cookies and similar technology to tell Meta which pages you visit so we can measure and improve our ads. Meta receives this data under its own <a href="https://www.facebook.com/privacy/policy" target="_blank" rel="noreferrer">privacy policy</a>, where you can also manage ad preferences.</p>
        <p><strong>Site analytics.</strong> We use our website platform's built-in analytics, which uses no cookies, stores nothing on your device, doesn't keep IP addresses and doesn't identify you. Lovable collects this data for us. <a href="https://lovable.dev/privacy" target="_blank" rel="noreferrer">Lovable's privacy policy</a> explains how it handles it. It records the pages visited, where visitors came from, their country, browser, operating system and device type, how long they stay, how fast pages load, errors, and which buttons and links are clicked. Detailed data is kept for 90 days and daily summaries for a year.</p>
        <p>We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you.</p>
        <p><strong>Hosting.</strong> Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.</p>
        <p><strong>Sign-in.</strong> If you sign in to the portal, your browser stores the information that keeps you signed in.</p>
      </section>
      <section>
        <h2>Keeping and protecting your information</h2>
        <p>We keep information while you are an applicant or agent with us and as long as needed for business, legal and licensing purposes. Access is limited by role and team, and sensitive credentials are encrypted or kept out of our database.</p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>You can ask to see, correct or delete your information, or stop emails or texts, by contacting us. Depending on where you live you may have additional rights, and we will honor requests as required by law.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions about this policy? Email <a href="mailto:support@vantage-financial.net">support@vantage-financial.net</a>.</p>
      </section>
    </LegalPage>
  );
}
