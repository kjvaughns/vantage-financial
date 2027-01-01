import { SARAH, SARAH_PIPELINE_TITLE, sarahCourseSmsHref } from "@/lib/sarah-support";
import careerGuide from "@/assets/agent-cloud-career-guide.pdf.asset.json";
import { DISCORD_INVITE_URL, NIPR_URL, STATE_REQUIREMENTS_URL, XCEL_COURSE_URL } from "@/lib/next-steps";

/** Shared next-step content for unlicensed applicants: course, licensing and Discord. */
export function UnlicensedNextSteps({ firstName, bookingLocked = false }: { firstName?: string | null; bookingLocked?: boolean } = {}) {
  return (
    <>
        {/* Step 1 — the course comes first */}
        <div className="vantage-card mt-4 border-vantage-gold/50 p-6 md:p-8">
          <div className="vantage-kicker mb-2">Step 1 · Do this first</div>
          <div className="font-display text-[clamp(26px,4vw,34px)] leading-tight text-vantage-ivory">
            Get your pre-licensing course
          </div>
          <p className="mt-2 max-w-[560px] text-[14.5px] leading-relaxed text-vantage-dim">
            Everything starts here. The course gets you ready for your state exam — the sooner you
            start, the sooner you're licensed and earning.
          </p>
          <div className="mt-4 inline-block rounded-md border border-vantage-gold/40 px-4 py-2.5 text-[13px] text-vantage-dim">
            Use partner code{" "}
            <span className="font-display text-[20px] tracking-wide text-vantage-gold">VANTAGE</span>{" "}
            when you sign up
          </div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <a
              href={XCEL_COURSE_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="vantage-btn-primary inline-block w-full px-8 py-4 text-center text-[16px] sm:w-auto"
            >
              Get the course →
            </a>
            <a
              href={careerGuide.url}
              target="_blank"
              rel="noreferrer noopener"
              className="vantage-btn-ghost inline-block w-full px-8 py-4 text-center text-[16px] sm:w-auto"
            >
              Read the career guide
            </a>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-vantage-muted">
            <a href={STATE_REQUIREMENTS_URL} target="_blank" rel="noreferrer noopener" className="underline underline-offset-4 hover:text-vantage-gold">
              Your state's requirements
            </a>
            <a href={NIPR_URL} target="_blank" rel="noreferrer noopener" className="underline underline-offset-4 hover:text-vantage-gold">
              Apply for your license (NIPR)
            </a>
          </div>
        </div>

        {/* Step 2 — text Sarah */}
        <div className="vantage-card mt-4 p-6 md:p-8">
          <div className="vantage-kicker mb-2">Step 2</div>
          <div className="font-display text-[clamp(24px,3.6vw,30px)] leading-tight text-vantage-ivory">
            Text {SARAH.name}, our {SARAH_PIPELINE_TITLE}
          </div>
          <p className="mt-2 max-w-[560px] text-[14.5px] leading-relaxed text-vantage-dim">
            Sarah is your main point of contact until you're licensed. Let her know you got the
            course — or when you plan to — and she'll help you every step of the way.
          </p>
          <div className="mt-5 grid gap-3 sm:flex">
            <a href={sarahCourseSmsHref(firstName, true)} className="vantage-btn-primary px-6 py-3.5 text-center text-[15px]">
              Text Sarah — I got the course
            </a>
            <a href={sarahCourseSmsHref(firstName, false)} className="vantage-btn-ghost px-6 py-3.5 text-center text-[15px]">
              Text Sarah — I haven't yet
            </a>
          </div>
          <p className="mt-3 text-[12.5px] text-vantage-faint">
            On a computer? Text Sarah at {SARAH.phone}.
          </p>
        </div>

        {/* Step 3 — Discord */}
        <div className="vantage-card mt-4 p-6 md:p-8">
          <div className="vantage-kicker mb-2">Step 3</div>
          <div className="font-display text-[clamp(24px,3.6vw,30px)] leading-tight text-vantage-ivory">
            Join the unlicensed Discord
          </div>
          <p className="mt-2 max-w-[560px] text-[14.5px] leading-relaxed text-vantage-dim">
            Meet the team, get announcements, and ask questions while you study.
          </p>
          <div className="mt-5">
            <a href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer noopener" className="vantage-btn-ghost inline-block w-full px-6 py-3.5 text-center text-[15px] sm:w-auto">
              Join the Discord →
            </a>
          </div>
        </div>

        {/* What happens next — mirrors the unlicensed email copy */}
        <div className="mt-14">
          <div className="vantage-kicker mb-4">What happens next</div>
          <div className="grid gap-4 md:grid-cols-3">
            {(bookingLocked ? LOCKED_NEXT_STEPS : NEXT_STEPS).map((s) => (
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
              {bookingLocked
                ? "You don't need to finish licensing before your interview. You just need to be ready to start."
                : "You don't need to finish licensing before your interview — it's your main next appointment. Getting a head start just means you move faster once you're in."}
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
    t: "Book your interview",
    d: "Pick a time for your 1:1 call with our team. Already booked? You're set.",
  },
  {
    n: "2",
    t: "Get a head start",
    d: "Join the Discord, start your pre-licensing course with partner code VANTAGE, and check your state requirements.",
  },
  {
    n: "3",
    t: "Attend & join",
    d: "Come to your call with your questions. If it's a fit, you'll get a short form to officially join the team.",
  },
];

const LOCKED_NEXT_STEPS = [
  { n: "1", t: "Get ready", d: "Watch the video, join the Discord, and set aside what you need for your pre-licensing course." },
  { n: "2", t: "Text Sarah", d: "Tell her when you can start your license and she'll help you from there." },
  { n: "3", t: "Book your 1:1", d: "We'll open up your interview so you can pick a time to talk with our team." },
];

const LICENSING_CHECKLIST = [
  "Attend your interview",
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
