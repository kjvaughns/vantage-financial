/** Two-step Needs Analysis drill: spot the hidden need, then choose the right pivot. Browser-safe. */
export type DrillStep = { options: string[]; answer: number; why: string };
export type DrillScenario = { id: string; level: "core" | "advanced"; client: string; prompt: string; need: DrillStep; pivot: DrillStep };


// Answers follow KJ's Needs Analysis script: policy age decides the path first
// (< 2 years → ask price, overpaying without veteran rates; 2+ years → ask what it's for),
// then the pitch cheat sheet (under $40K → final expense inflation; over $50K → term conversion),
// plus the prepaid funeral, body donation, VA/VGLI and work insurance rebuttals.
const LT2 = "They're likely overpaying because their veteran benefits were never activated";
const INFL = "Their coverage won't keep up with rising final expense costs";
const TERM = "It's almost certainly term coverage they'll likely outlive";
const NONE = "They have no real need — wrap up the call";
const TRAP_PATH = "Their policy was probably sold for retirement savings, not to cover a funeral";
const opts = [LT2, INFL, TERM, TRAP_PATH];
const PRICE_FIX = "Ask the monthly price, ask \"Do you have cancer or anything as serious?\" and which company, explain the veteran benefits were never activated so they're overpaying, then transition to medical to beat the price";
const INFL_FIX = "Ask \"Why only $__K, is that all you could get approved for?\" and about cancer, explain final expenses run $15–30K and rising with inflation, then transition to medical to fix it with veteran rates";
const TERM_FIX = "Ask if they didn't qualify for whole life or the agent just signed them up for term, explain term pays nothing if they outlive it, ask about cancer and state benefits, then switch it to veteran burial coverage";
const REPLACE_NOW = "Agree the policy was the wrong fit, ask what the coverage is actually meant to do, then replace it with a permanent veteran burial policy";
const QUOTE_ONLY = "Explain the risk, then go straight to medical and read them a price without asking burial, leave money behind, or both";
const fixes = [PRICE_FIX, INFL_FIX, TERM_FIX, REPLACE_NOW];

// Step 2 decoys mirror wrong Step 1 picks, so a wrong diagnosis leads to a matching (wrong) move.
const WRAP_UP = "Agree they're covered, thank them for their time and end the call";
const s = (id: string, level: DrillScenario["level"], client: string, prompt: string, need: DrillStep, pivot: DrillStep): DrillScenario => {
  const mirror: Record<string, string> = { [LT2]: PRICE_FIX, [INFL]: INFL_FIX, [TERM]: TERM_FIX, [TRAP_PATH]: REPLACE_NOW, [NONE]: WRAP_UP };
  const decoys = need.options.filter((o, n) => n !== need.answer).map((o) => mirror[o]).filter((o): o is string => !!o);
  const options = pivot.options.map((o, n) => (n === pivot.answer || pivot.options === fixes ? o : decoys.shift() ?? o));
  return { id, level, client, prompt, need, pivot: { ...pivot, options } };
};
const path = (answer: number, why: string): DrillStep => ({ options: opts, answer, why });
const fix = (answer: number, why: string): DrillStep => ({ options: fixes, answer, why });

export const NEEDS_DRILL: DrillScenario[] = [
  s("mary", "core", "Mary, 66", "Got a policy 8 months ago. Pays $92/month for $12,000 of whole life. She mainly wanted her kids not to pay for her funeral.",
    path(0, "8 months is under 2 years, so the age path wins: ask the price. $92/month for $12K means she's severely overpaying."),
    fix(0, "\"They set you up with an open market policy but never activated your veteran benefits… you'd rather pay less for the same if not more coverage, so let's fix that.\" Then medical to beat the price.")),
  s("robert", "core", "Robert, 71", "Got a policy 7 years ago with $18,000 of coverage. Wants burial covered and something left for his daughter.",
    path(1, "7 years old and $18K is under $40K → Final Expense Inflation. Skip asking the price."),
    fix(1, "Final expenses run $15–30K and rising, so $18K won't cover burial and leave something for his daughter.")),
  s("linda", "core", "Linda, 63", "Got a policy 9 years ago: $100,000 for $78/month. Got it to protect her husband.",
    path(2, "9 years old and $100K is over $50K → Term Conversion."),
    fix(2, "Term only pays if she passes during the window; most people outlive it. Switch her to veteran burial coverage.")),
  s("james", "core", "James, 69", "Got a policy 4 years ago with $35,000. Wants burial covered and to leave his grandkids a little something.",
    path(1, "4 years old and $35K is under $40K → Final Expense Inflation."),
    fix(1, "At $35K it won't cover burial plus something for the grandkids long term once inflation hits.")),
  s("barbara", "core", "Barbara, 74", "Says she doesn't need life insurance — she prepaid her funeral 5 years ago. No other coverage.",
    { options: ["Prepaid funerals usually cover only the casket and service — and may not be honored if the funeral home closes or changes owners", "Her prepaid plan already covers the cemetery plot and medical bills", "She needs term life", NONE], answer: 0, why: "Outside costs like the cemetery plot, digging the grave and medical bills still fall on her family." },
    { options: ["Ask which funeral home, if it's paid off and how much she paid, explain what it doesn't cover, then go back to the IF NO questions", "Tell her to cancel the prepaid plan", "Ask her to send the prepaid contract and promise to call back next week", QUOTE_ONLY], answer: 0, why: "\"That's why the veterans always recommend some type of permanent burial coverage… let's fix that.\" Then transition back to IF NO." }),
  s("carl", "core", "Carl, 68", "Plans to donate his body to science. No policy. His kids know his wishes.",
    { options: ["Donation programs turn people down for many reasons, so he needs a backup plan", "He has no need", "He's overpaying", "He needs term life"], answer: 0, why: "He has to enroll and be accepted, and they can't take him if he dies 100+ miles from home, unwitnessed, in a medical-examiner case, when they're full, or with a communicable disease." },
    { options: ["Ask if he has the membership card, explain how the program works and its exclusions, then position coverage as the backup plan", "Argue him out of donating", "Drop it", QUOTE_ONLY], answer: 0, why: "\"There's a lot of reasons why they can't take you, so that's why they always recommend having a backup plan.\"" }),
  s("patricia", "core", "Patricia, 70", "Got a policy 1 year ago: $15,000 for $61/month. After going through medical, your price is slightly higher for the same coverage.",
    { options: ["Her rate is already as good as it gets, but $15,000 won't stretch far enough — the real need is more coverage", "She's in good shape and there's no real need", "She's likely overpaying because her veteran benefits were never activated", "It's almost certainly term coverage she'll likely outlive"], answer: 0, why: "Policy is under 2 years, but the quote came in higher, so don't fight on price. Shift to more coverage and the over-2-years path." },
    { options: ["Ask what the policy is meant to cover, explain final expenses keep rising and her current amount may not cover everything, then get her more coverage at veteran rates", "Thank her, tell her she has a great rate, and politely end the call", "Re-quote the same amount and keep explaining why she's overpaying", "Ask if she didn't qualify for whole life, explain she'll outlive the term, then switch to veteran burial coverage"], answer: 0, why: "$15K is under $40K, so it's the Final Expense Inflation pitch, aimed at more coverage." }),
  s("derrick", "core", "Derrick, 58", "Has $75,000 through his job. No personal policy. Says he's covered.",
    { options: ["Work coverage is group life owned by the employer — it ends when he quits, is laid off or retires", "His work plan keeps paying after he retires", TERM, NONE], answer: 0, why: "It's not his, and it expires with his job." },
    { options: ["Ask if he's still working or retired, explain group life expires, then ask: burial costs, leave money behind, or both?", "Tell him to drop the job plan", "Agree and hang up", QUOTE_ONLY], answer: 0, why: "\"They just want to make sure you have something you control that never expires.\" Then transition to medical / back to IF NO." }),
  s("gloria", "core", "Gloria, 77", "Got a policy 6 years ago with $10,000. Only wants cremation, doesn't care about leaving money.",
    path(1, "6 years old and $10K is under $40K → Final Expense Inflation."),
    fix(1, "Ask \"Is that all you could get approved for?\" and explain final expense costs keep rising, so $10K may not cover everything long term.")),
  s("thomas", "core", "Thomas, 65", "Has $60,000 he bought 5 years ago for $49/month. Didn't want his wife dealing with funeral costs.",
    path(2, "5 years old and $60K is over $50K → Term Conversion."),
    fix(2, "Ask if he didn't qualify for whole life, explain he'll likely outlive the term, then switch to veteran burial coverage.")),
  // Harder set — same script, trickier details
  s("frank", "advanced", "Frank, 73", "Retired Army. Says \"I don't pay anything for my insurance\" — he has VA/VGLI coverage.",
    { options: ["Once retired, VA coverage turns into term that gets more expensive every 5 years", "His VA coverage is a permanent policy he owns", INFL, NONE], answer: 0, why: "VGLI rises every 5 years and becomes unsustainable as he ages." },
    { options: ["Thank him for his service, ask active or retired, ask if he got the updated veteran burial benefit and his branch, explain the 5-year increases and recommend a smaller permanent policy he owns", "Tell him to cancel VGLI", "Agree it's free and hang up", QUOTE_ONLY], answer: 0, why: "\"That's why the Veterans always recommend you have a smaller permanent policy you own.\"" }),
  s("marcus", "advanced", "Marcus, 62", "Got a $55,000 policy 18 months ago.",
    path(0, "Trap: it's over $50K, but it's under 2 years old — policy age decides first, so ask the price, not Term Conversion."),
    fix(0, "Under 2 years: ask the monthly price, ask about cancer and the company, then medical to beat the price.")),
  s("dorothy", "advanced", "Dorothy, 70", "Got a $25,000 policy 3 years ago. Says \"That's all they'd approve me for.\"",
    path(1, "3 years old and under $40K → Final Expense Inflation."),
    fix(1, "She just answered \"Is that all you could get approved for?\" — follow with \"Do you have cancer or anything as serious?\" and the inflation pitch.")),
  s("evelyn", "advanced", "Evelyn, 68", "Has a prepaid funeral she's still making payments on. She heard the funeral home might be sold.",
    { options: ["If the funeral home changes owners, they may not honor her prepaid — and it still leaves outside costs", "If she finishes the payments, the funeral home has to honor it", INFL, NONE], answer: 0, why: "Ownership changes and outside costs (plot, grave digging, medical bills) are exactly the prepaid funeral risk." },
    { options: ["Ask which funeral home, if it's paid off and how much she's paid, explain the risks, then go back to the IF NO questions", "Tell her to stop paying the funeral home", "Thank her and hang up", QUOTE_ONLY], answer: 0, why: "Then transition back to IF NO." }),
  s("leon", "advanced", "Leon, 66", "Says \"I have insurance through my job.\" When you ask, he says he retired last spring.",
    { options: ["Group life expires when you retire — his coverage has likely already ended", "He can keep his work plan at the group rate after retiring", TERM, NONE], answer: 0, why: "Group life is tied to employment, and he's no longer employed." },
    { options: ["Explain group life ends at retirement, then ask: burial costs, leave money behind, or both?", "Tell him he's fine", "Hang up", QUOTE_ONLY], answer: 0, why: "Move him into IF NO: priority, beneficiary, and why." }),
  s("harold", "advanced", "Harold, 75", "Plans to donate his body to science. Spends half the year at his daughter's home 300 miles away.",
    { options: ["If he dies 100+ miles from home, the program can't take him", "His donation membership guarantees they can take him", INFL, NONE], answer: 0, why: "Distance is one of the exclusions, and he's away half the year." },
    { options: ["Ask for his membership card, walk through the exclusions (distance, unwitnessed, medical examiner, full, communicable disease), then set up the backup plan", "Tell him not to travel", "Drop it", QUOTE_ONLY], answer: 0, why: "\"That's why they always recommend having a backup plan.\"" }),
  s("gwen", "advanced", "Gwen, 67", "Got a $30,000 whole life policy 20 months ago. Says she loves it and the price never goes up.",
    path(0, "Trap: under $40K and whole life, but it's only 20 months old — policy age decides first, so ask the price."),
    fix(0, "Under 2 years: ask the monthly price, ask about cancer and the company, explain veteran benefits were never activated, then medical to beat the price.")),
  s("earl", "advanced", "Earl, 72", "Got a $150,000 policy 12 years ago to cover his mortgage. The house is paid off now.",
    path(2, "12 years old and well over $50K → Term Conversion, no matter why he bought it."),
    fix(2, "Ask if he didn't qualify for whole life or was just signed up for term, explain he'll likely outlive it, ask about cancer, then switch to veteran burial coverage.")),
  s("nadine", "advanced", "Nadine, 64", "Got a $20,000 policy 26 months ago. Says \"It's whole life, so I'm all set.\"",
    path(1, "Trap: 26 months is over 2 years, and $20K is under $40K → Final Expense Inflation, even though it's whole life."),
    fix(1, "Ask \"Why only $20K, is that all you could get approved for?\" and about cancer, explain final expenses run $15–30K and rising, then medical.")),
  s("ruth", "advanced", "Ruth, 69", "Says she doesn't have any coverage at all.",
    { options: ["IF NO — she's still open, so build the need", NONE, LT2, TERM], answer: 0, why: "No coverage means the IF NO path." },
    { options: ["Ask burial, leave money behind, or both; who's the beneficiary and their name; why she wants it; what stopped her before; then \"something is better than nothing\" and medical", "Read her a price right away", "Tell her to call back later", "Sell term"], answer: 0, why: "Make her explain her need and sell herself on it before medical." }),
];

/** Score: a scenario counts as correct only when both steps are right. */
export function scoreDrill(results: { need: boolean; pivot: boolean }[]) {
  const correct = results.filter((r) => r.need && r.pivot).length;
  return { correct, total: results.length, percent: results.length ? Math.round((correct / results.length) * 100) : 0 };
}

/** Harder scenarios per daily set, by weekday: Monday is all core, Friday all harder. */
const HARD_BY_DAY: Record<string, number> = { monday: 0, tuesday: 2, wednesday: 3, thursday: 4, friday: 5 };
export const DAILY_SET_SIZE = 5;

export function hardCountForDay(dayLabel?: string | null) {
  const key = Object.keys(HARD_BY_DAY).find((d) => new RegExp(d, "i").test(dayLabel ?? ""));
  return key ? HARD_BY_DAY[key]! : 2;
}

function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
function shuffled<T>(items: T[], rand: () => number) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
function shuffleStep(step: DrillStep, rand: () => number): DrillStep {
  const order = shuffled(step.options.map((_, n) => n), rand);
  return { ...step, options: order.map((n) => step.options[n]!), answer: order.indexOf(step.answer) };
}

/** No answer in the first slot, and no slot reused for more than 3 of the 10 steps in a set. */
const MAX_AT_POSITION = 3;
function placeStep(step: DrillStep, rand: () => number, used: number[], avoid?: number): DrillStep {
  let out = shuffleStep(step, rand);
  for (let t = 0; t < 24; t++) {
    const p = out.answer;
    if (p !== 0 && p !== avoid && (used[p] ?? 0) < MAX_AT_POSITION) break;
    out = shuffleStep(step, rand);
  }
  const at = out.answer;
  if (at === 0 || at === avoid || (used[at] ?? 0) >= MAX_AT_POSITION) {
    const target = [1, 2, 3].find((i) => i !== avoid && (used[i] ?? 0) < MAX_AT_POSITION) ?? [1, 2, 3].find((i) => i !== avoid) ?? 1;
    const options = [...out.options];
    const a = options[at]!, b = options[target]!;
    options[at] = b; options[target] = a;
    out = { ...out, options, answer: target };
  }
  used[out.answer] = (used[out.answer] ?? 0) + 1;
  return out;
}

/** The fixed 5-scenario set for one training day: same every visit, harder as the week goes on. */
export function dailyDrillSet(seed: string, dayLabel?: string | null): DrillScenario[] {
  const rand = seeded(seed);
  const hard = hardCountForDay(dayLabel);
  const pick = (level: DrillScenario["level"], n: number) => shuffled(NEEDS_DRILL.filter((x) => x.level === level), rand).slice(0, n);
  const used = [0, 0, 0, 0];
  return shuffled([...pick("core", DAILY_SET_SIZE - hard), ...pick("advanced", hard)], rand)
    .map((x) => {
      const need = placeStep(x.need, rand, used);
      return { ...x, need, pivot: placeStep(x.pivot, rand, used, need.answer) };
    });
}

/** Legacy check for Monday's Needs Analysis day. */
export function isNeedsAnalysisDay(day: { title?: string | null; day_label?: string | null }) {
  return /needs/i.test(day.title ?? "") && /monday/i.test(day.day_label ?? "");
}
