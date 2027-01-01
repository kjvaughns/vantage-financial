export const SARAH = {
  name: "Sarah Bennett",
  title: "Executive Assistant to KJ Vaughns | Vantage Financial",
  phone: "+1 469-798-3518",
  email: "sarah@vantage-financial.net",
  sms: "sms:+14697983518",
};

export function sarahSmsHref(firstName?: string | null) {
  const name = firstName?.trim() || "a Vantage applicant";
  return `${SARAH.sms}?&body=${encodeURIComponent(`Hey Sarah, it's ${name}!`)}`;
}


export const SARAH_PIPELINE_TITLE = "Pipeline Director";

/** Pre-typed text for unlicensed applicants telling Sarah whether they bought the course. */
export function sarahCourseSmsBody(firstName: string | null | undefined, purchased: boolean) {
  const name = firstName?.trim();
  const intro = name ? `Hi Sarah, it's ${name}.` : "Hi Sarah, it's [your name].";
  return purchased
    ? `${intro} I just purchased the pre-licensing course with code VANTAGE and I'm ready to get started!`
    : `${intro} I haven't purchased the pre-licensing course yet, but I plan to get it by ____.`;
}

export function sarahCourseSmsHref(firstName: string | null | undefined, purchased: boolean) {
  return `${SARAH.sms}?&body=${encodeURIComponent(sarahCourseSmsBody(firstName, purchased))}`;
}

/** Pre-typed text for applicants who couldn't cover the licensing cost when they applied. */
export function sarahReadySmsHref(firstName: string | null | undefined) {
  const name = firstName?.trim() || "a Vantage applicant";
  return `${SARAH.sms}?&body=${encodeURIComponent(`Hey Sarah, it's ${name}! I'm ready to start my license and book my 1:1 interview.`)}`;
}
