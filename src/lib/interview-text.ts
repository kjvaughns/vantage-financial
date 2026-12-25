import { interviewTime, type InterviewConfirmationState } from "./interview-confirmation";
import { formatDate, formatTime, firstNameOf } from "./email/vars";
import { phoneHref } from "./phone";

export type InterviewTextKind = "booking" | "same_day";
export function interviewTextKind(value: unknown): InterviewTextKind | undefined {
  return value === "booking" || value === "same_day" ? value : undefined;
}
export function interviewText(kind: InterviewTextKind, applicant: InterviewConfirmationState & { first_name?: string | null }, agentName?: string | null): { text: string; error: string | null } {
  const name = firstNameOf(applicant.first_name);
  if (!name) return { text: "", error: "Add the applicant’s first name before preparing this text." };
  if (kind === "same_day") return { text: `Yoo ${name}, we still good for today?`, error: null };
  const sender = agentName?.trim();
  if (!sender) return { text: "", error: "Your profile name is needed to prepare this text." };
  const at = interviewTime(applicant);
  const date = formatDate(at);
  const time = formatTime(at);
  if (!date || !time) return { text: "", error: "Schedule the interview before preparing this text." };
  return { text: `Yooo what’s good ${name}! This is ${sender} with Vantage Financial. Just saw you booked with us for ${date} at ${time}. That time still works for you?`, error: null };
}
export function interviewSmsHref(phone: string | null | undefined, text: string, ios = false): string | null {
  const number = phoneHref(phone);
  if (!number || !/^\+?\d{10,15}$/.test(number) || !text) return null;
  return `sms:${number}${ios ? "&" : "?"}body=${encodeURIComponent(text)}`;
}
export function interviewTextPortalPath(id: string, kind: InterviewTextKind): string {
  return `/portal/applicants?open=${encodeURIComponent(JSON.stringify(id))}&text=${encodeURIComponent(JSON.stringify(kind))}`;
}
export function interviewTextEmailUrl(base: string, id: string, kind: InterviewTextKind): string {
  return `${base.replace(/\/$/, "")}/login?next=${encodeURIComponent(interviewTextPortalPath(id, kind))}`;
}
