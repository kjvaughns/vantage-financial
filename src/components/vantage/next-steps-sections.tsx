import { DISCORD_INVITE_URL, NIPR_URL, STATE_REQUIREMENTS_URL, XCEL_COURSE_URL } from "@/lib/next-steps";

/** Shared next-step content for unlicensed applicants: course, licensing and Discord. */
export function UnlicensedNextSteps() {
  return (
    <>
        {/* Head start: licensing course + community */}
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="vantage-card flex flex-col gap-3 p-6">
            <div className="font-display text-[20px] leading-tight text-vantage-ivory">
              Start your pre-licensing course
            </div>
            <p className="text-[13.5px] leading-relaxed text-vantage-dim">
              Life insurance pre-licensing through our official partner, Agent Cloud: Licensing — work
              through it at your own pace and you'll be ready for the state exam.
            </p>
            <div className="rounded-md border border-vantage-gold/40 px-4 py-3 text-[13px] text-vantage-dim">
              Partner code:{" "}
              <span className="font-display text-[18px] tracking-wide text-vantage-gold">VANTAGE</span>
              <div className="mt-1 text-[12px]">Enter it when you sign up.</div>
            </div>
            <a
              href={XCEL_COURSE_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="vantage-btn-ghost mt-auto px-5 py-3 text-center text-[14px]"
            >
              Open the course →
            </a>
          </div>

          <div className="vantage-card flex flex-col gap-3 p-6">
            <div className="font-display text-[20px] leading-tight text-vantage-ivory">
              Get licensed in your state
            </div>
            <p className="text-[13.5px] leading-relaxed text-vantage-dim">
              Check your state requirements, then apply for your license on NIPR — plus
              fingerprinting if your state requires it.
            </p>
            <a
              href={STATE_REQUIREMENTS_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="vantage-btn-ghost px-5 py-3 text-center text-[14px]"
            >
              State requirements →
            </a>
            <a
              href={NIPR_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="vantage-btn-ghost mt-auto px-5 py-3 text-center text-[14px]"
            >
              Apply for license →
            </a>
          </div>

          <div className="vantage-card flex flex-col gap-3 p-6">
            <div className="font-display text-[20px] leading-tight text-vantage-ivory">
              Join the Vantage Discord
            </div>
            <p className="text-[13.5px] leading-relaxed text-vantage-dim">
              This is where the team lives — training, announcements, and the people who'll help you
              get licensed and producing fast.
            </p>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="vantage-btn-ghost mt-auto px-5 py-3 text-center text-[14px]"
            >
              Join the Discord →
            </a>
          </div>
        </div>

        {/* What happens next — mirrors the unlicensed email copy */}
        <div className="mt-14">
          <div className="vantage-kicker mb-4">What happens next</div>
          <div className="grid gap-4 md:grid-cols-3">
            {NEXT_STEPS.map((s) => (
              <div key={s.n} className="vantage-card flex flex-col gap-2.5 p-6">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-vantage-gold/50 font-display text-[18px] text-vantage-gold">
                  {s.n}
                </div>
                <div className="font-display text-[20px] leading-tight text-vantage-ivory">{s.t}</div>
                <div className="text-[13.5px] leading-relaxed text-vantage-dim">{s.d}</div>
              </div>
            ))}
          </div>

          <div className="vantage-card mt-4 p-6 md:p-7">
            <div className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-vantage-muted">
              Licensing checklist
            </div>
            <div className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
              {LICENSING_CHECKLIST.map((c) => (
                <div key={c} className="flex items-start gap-3 text-[14.5px] text-vantage-fog">
                  <span className="mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-[4px] border border-vantage-gold/40" />
                  {c}
                </div>
              ))}
            </div>
            <p className="mt-4 text-[12.5px] leading-relaxed text-vantage-faint">
              You don't need to finish licensing before the group session — it's your main next
              appointment. Getting a head start just means you move faster once you're in.
            </p>
          </div>
        </div>
    </>
  );
}

/** Shared next-step content for licensed applicants: call prep, Discord and onboarding track. */
export function LicensedNextSteps() {
  return (
    <>
        {/* Licensed-agent resources — prep for the call and the team Discord */}
        <div className="mt-6 grid gap-4 text-left md:grid-cols-2">
          <div className="vantage-card flex flex-col gap-3 p-6">
            <div className="font-display text-[20px] leading-tight text-vantage-ivory">
              Have these ready for the call
            </div>
            <ul className="flex flex-col gap-2.5">
              {CALL_PREP.map((p) => (
                <li key={p} className="flex items-start gap-3 text-[14px] leading-relaxed text-vantage-fog">
                  <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-vantage-gold" />
                  {p}
                </li>
              ))}
            </ul>
          </div>

          <div className="vantage-card flex flex-col gap-3 p-6">
            <div className="font-display text-[20px] leading-tight text-vantage-ivory">
              Join the Vantage Discord
            </div>
            <p className="text-[13.5px] leading-relaxed text-vantage-dim">
              Training, carrier updates, announcements, and the producers who'll help you get writing
              business fast.
            </p>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="vantage-btn-ghost mt-auto px-5 py-3 text-center text-[14px]"
            >
              Join the Discord →
            </a>
          </div>
        </div>

        {/* What happens next — licensed producer track, no pre-licensing */}
        <div className="mt-12 text-left">
          <div className="vantage-kicker mb-4">What happens next</div>
          <div className="grid gap-4 md:grid-cols-3">
            {LICENSED_STEPS.map((s) => (
              <div key={s.n} className="vantage-card flex flex-col gap-2.5 p-6">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-vantage-gold/50 font-display text-[18px] text-vantage-gold">
                  {s.n}
                </div>
                <div className="font-display text-[20px] leading-tight text-vantage-ivory">{s.t}</div>
                <div className="text-[13.5px] leading-relaxed text-vantage-dim">{s.d}</div>
              </div>
            ))}
          </div>
        </div>
    </>
  );
}

const NEXT_STEPS = [
  {
    n: "1",
    t: "Reserve your seat",
    d: "Book a seat in the next group session — Mondays and Thursdays at 6:00 PM Central. Already booked? You're set.",
  },
  {
    n: "2",
    t: "Get a head start",
    d: "Join the Discord, start your pre-licensing course with partner code VANTAGE, and check your state requirements.",
  },
  {
    n: "3",
    t: "Attend & join",
    d: "Come to the session with your questions. If it's a fit, you'll get a short form to officially join the team.",
  },
];

const LICENSING_CHECKLIST = [
  "Attend the group session",
  "Join the Vantage Discord",
  "Life Insurance Pre Licensing — start the course",
  "Complete the required education",
  "Schedule and pass the state exam",
  "State Requirements — check the steps for your state",
  "Apply for License — apply on nipr.com",
  "Complete Vantage onboarding",
];

const CALL_PREP = [
  "Your NPN (National Producer Number)",
  "States you're licensed in, plus any lines beyond life",
  "Carriers you're currently appointed with and your release status",
  "Roughly what you're writing now, and what you want to be writing",
  "If you have agents joining you, how many and where they're licensed",
];

const LICENSED_STEPS = [
  {
    n: "1",
    t: "Watch the video, then take the call",
    d: "The video covers the opportunity so we can spend the call on your business, not the basics.",
  },
  {
    n: "2",
    t: "Get contracted",
    d: "We handle carrier contracting and appointments, and set your comp level and override structure.",
  },
  {
    n: "3",
    t: "Onboard and start writing",
    d: "AgentLink contracting, lead flow turned on, and live training with the team — usually within days.",
  },
];
