/** Two-step Needs Analysis drill: spot the hidden need, then choose the right pivot. Browser-safe. */
export type DrillStep = { options: string[]; answer: number; why: string };
export type DrillScenario = { id: string; level: "core" | "advanced"; client: string; prompt: string; need: DrillStep; pivot: DrillStep };

const s = (id: string, level: DrillScenario["level"], client: string, prompt: string, need: DrillStep, pivot: DrillStep): DrillScenario => ({ id, level, client, prompt, need, pivot });

export const NEEDS_DRILL: DrillScenario[] = [
  s("mary", "core", "Mary, 66", "Got a policy 8 months ago. Pays $92/month for $12,000 of whole life. She mainly wanted her kids not to pay for her funeral.",
    { options: ["She's fully covered and needs nothing", "She's likely overpaying and may be in a graded / 2-year waiting period", "She needs a much larger policy for income replacement", "Her policy has expired"], answer: 1, why: "$92 for $12k at 66 is high. That price usually means a graded or guaranteed-issue plan, so her kids may get only premiums back if she passes in the first two years." },
    { options: ["Tell her to cancel today", "Ask if there's a waiting period, run health questions, and see if she qualifies for day-one coverage — keep the old policy until the new one is approved", "Sell her a second policy on top without asking anything", "Leave it alone, it's whole life"], answer: 1, why: "Confirm the waiting period first, then qualify her. Never let a client drop coverage before new coverage is in force." }),
  s("robert", "core", "Robert, 71", "Got a policy 7 years ago with $18,000 of coverage. Wants burial covered and something left for his daughter.",
    { options: ["Nothing — 7 years means it's safe", "Find out if it's term (it may end soon) and whether $18k really covers burial plus a gift", "He's overpaying", "He needs disability insurance"], answer: 1, why: "Many policies bought in their 60s are term and end at 75–80. And burial alone can take most of $18k, leaving little for his daughter." },
    { options: ["Replace it outright", "Confirm the policy type and end date, then add coverage to fill the gap for his daughter", "Tell him to save cash instead", "Skip to closing"], answer: 1, why: "His policy is past contestability — keep it. Supplement the gap instead of replacing." }),
  s("linda", "core", "Linda, 63", "Got a policy 9 years ago: $100,000 for $78/month. Got it to protect her husband.",
    { options: ["She's overinsured", "A $100k policy at that price is almost always term — it may expire soon and leave her husband with nothing", "She's in a waiting period", "She only needs burial coverage"], answer: 1, why: "$78 for $100k is term pricing. A 10-year term bought 9 years ago ends next year." },
    { options: ["Ask when the term ends and set up permanent coverage now while she's healthy", "Tell her she's fine", "Cancel the term today", "Sell an annuity"], answer: 0, why: "Lock in permanent coverage before the term ends and before health changes. Keep the term running until the new policy is active." }),
  s("james", "core", "James, 69", "Got a policy 4 years ago with $35,000. Wants burial covered and to leave his grandkids a little something.",
    { options: ["He's past the 2-year period, so check the type — term may end before he does", "He's overpaying", "He's in a waiting period", "He doesn't need anything"], answer: 0, why: "4 years in means it's past contestability. The real risk is term coverage ending in his late 70s." },
    { options: ["Replace it with a cheaper policy", "Confirm whether it's term or whole life and the end date; if permanent, keep it and only fill gaps", "Tell him to drop it", "Push a bigger policy"], answer: 1, why: "A good, permanent policy past contestability should stay. Your job is to confirm, not replace." }),
  s("barbara", "core", "Barbara, 74", "Says she doesn't need life insurance — she prepaid her funeral 5 years ago. No other coverage.",
    { options: ["She's fully covered", "A prepaid funeral covers the service only — not medical bills, debts, cemetery costs, or travel for family", "She needs term life", "She's in a waiting period"], answer: 1, why: "Prepaid plans often leave out the plot, headstone, opening/closing, final medical bills and debts." },
    { options: ["Thank her and hang up", "Ask what the plan doesn't cover and who pays the rest, then offer a small policy for those leftover costs", "Tell her to cancel the prepaid plan", "Sell a $250k policy"], answer: 1, why: "Respect what she already did. Find the gaps and size a policy for what's left." }),
  s("carl", "core", "Carl, 68", "Plans to donate his body to science. No policy. His kids know his wishes.",
    { options: ["He has no need", "Donation programs can turn bodies down (illness, autopsy, distance) — then his kids pay for everything", "He needs income replacement", "He's overpaying"], answer: 1, why: "Programs reject donations often. With no backup plan, the full cost falls on his kids at the worst time." },
    { options: ["Argue against donating", "Honor his wish, ask 'What happens if they can't accept you?', and set up a small backup policy for transport, memorial and final bills", "Drop it", "Sell a large policy"], answer: 1, why: "Support his choice and protect his kids with a backup plan." }),
  s("patricia", "core", "Patricia, 70", "Got a policy 1 year ago: $15,000 for $61/month. Your quote for the same coverage is slightly higher.",
    { options: ["Replace it anyway", "Her policy is a better deal — the only question is whether it has a waiting period", "She needs more income", "She's overinsured"], answer: 1, why: "If your price is higher for the same coverage, replacing hurts her. Only check for a waiting period or gap." },
    { options: ["Keep her policy, confirm it's day-one coverage, and only offer extra if there's a real gap", "Replace it to earn the sale", "Tell her to cancel", "Ignore the quote"], answer: 0, why: "Doing right by her builds trust and referrals. Never replace for a worse deal." }),
  s("derrick", "core", "Derrick, 58", "Has $75,000 through his job. No personal policy. Says he's covered.",
    { options: ["He's covered for life", "Work coverage usually ends when he retires, quits or is let go — and it's often hard to keep", "He's in a waiting period", "He's overpaying"], answer: 1, why: "Group life is tied to the job. At 58, retirement is close, and coverage ends with it." },
    { options: ["Ask what happens to it when he retires, then set up personal coverage he owns now while he's healthier", "Tell him to quit the job plan", "Agree and hang up", "Sell an annuity"], answer: 0, why: "Buying personal coverage now locks in better rates and health than waiting until retirement." }),
  s("gloria", "core", "Gloria, 77", "Got a policy 6 years ago with $10,000. Only wants cremation, doesn't care about leaving money.",
    { options: ["She's underinsured", "She's likely covered — cremation usually costs well under $10k. Just confirm it's permanent", "She needs income replacement", "She's in a waiting period"], answer: 1, why: "Her goal is small and clear. The only real risk is if it's term and ends." },
    { options: ["Confirm it's whole life, honor her wishes, and don't push extra coverage", "Sell her a bigger policy", "Replace it", "Tell her to cancel"], answer: 0, why: "Not every call is a sale. Confirming she's set builds trust." }),
  s("thomas", "core", "Thomas, 65", "Has $60,000 he bought 5 years ago for $49/month. Didn't want his wife dealing with funeral costs.",
    { options: ["$60k for $49 at that age is term pricing — it may end before he needs it", "He's overpaying", "He's in a waiting period", "He's fully set"], answer: 0, why: "Permanent $60k at 60 costs much more than $49. That's term, and it will end." },
    { options: ["Ask the end date and set up permanent final-expense coverage before it ends", "Tell him he's fine", "Cancel the term today", "Sell more term"], answer: 0, why: "He wants his wife protected at death, whenever it happens — that needs permanent coverage." }),
  // Advanced bank
  s("health-locked", "advanced", "Walter, 72", "Pays $95/month on an old $15,000 policy bought 9 years ago. Six months ago he was diagnosed with congestive heart failure and has diabetes with neuropathy.",
    { options: ["He's overpaying — replace him", "His health now likely blocks day-one coverage elsewhere — his old policy is his best asset", "He needs term life", "He's in a waiting period"], answer: 1, why: "With CHF he would only qualify for guaranteed issue with a 2-year wait. Replacing would leave his family exposed." },
    { options: ["Keep his policy in force, make sure premiums stay paid, and only add a small graded plan if there's a gap", "Replace it today", "Tell him to stop paying", "Sell a large term policy"], answer: 0, why: "Protecting existing coverage is the right call when health has changed." }),
  s("debt", "advanced", "Denise, 67", "Has $10,000 whole life. Co-signed a $22,000 car loan for her son and has $8,000 on credit cards. Wants 'just burial'.",
    { options: ["She's covered", "Her real need is burial plus debts that could land on her family", "She needs disability", "She's in a waiting period"], answer: 1, why: "A co-signed loan can become her son's full burden. 'Just burial' hides a bigger gap." },
    { options: ["Ask who'd pay the loan and cards, then size coverage for burial plus debts while keeping her current policy", "Replace her policy", "Sell only $5k", "Ignore the debt"], answer: 0, why: "Uncover the hidden obligations, then size for them." }),
  s("lapse", "advanced", "Henry, 70", "Has a $20,000 whole life policy from 15 years ago. Says he 'stopped paying a few months ago' because money's tight.",
    { options: ["He's still covered", "His policy may be lapsed or in a grace / reinstatement window — he may have no coverage right now", "He's overpaying", "He's fine"], answer: 1, why: "Missed payments can lapse a policy. Reinstating an old policy is often far better than starting over." },
    { options: ["Help him call the carrier about reinstatement or reduced paid-up options before writing anything new", "Write a new policy immediately", "Tell him nothing can be done", "Sell term"], answer: 0, why: "Save the old policy first; it has years of value and no new waiting period." }),
  s("spouse", "advanced", "Ruth, 69", "Her husband's $50,000 policy names her as beneficiary. She has no coverage of her own. Husband is 75 with health issues.",
    { options: ["She's set through her husband", "She has zero coverage on her own life — if she passes first, nothing pays her final expenses", "She's in a waiting period", "She's overinsured"], answer: 1, why: "Being a beneficiary isn't coverage. Her own death creates its own costs." },
    { options: ["Set up her own final-expense policy and confirm who'd be her beneficiary", "Add her to his policy", "Tell her she's fine", "Replace his policy"], answer: 0, why: "Each person needs their own coverage." }),
  s("beneficiary", "advanced", "George, 74", "Has $25,000 whole life from 12 years ago. His wife — the listed beneficiary — passed last year. He wants it to go to his grandson.",
    { options: ["He needs a new policy", "The policy is fine but the beneficiary is outdated — money could go to his estate and probate", "He's overpaying", "He's in a waiting period"], answer: 1, why: "A deceased beneficiary sends the benefit through probate, delaying or reducing what his grandson gets." },
    { options: ["Help him contact the carrier to update the beneficiary, and keep the policy", "Replace it to fix the beneficiary", "Cancel it", "Ignore it"], answer: 0, why: "A simple beneficiary change solves it. Replacing would waste years of value." }),
  s("graded-near-end", "advanced", "Shirley, 68", "Got a guaranteed-issue $8,000 policy 22 months ago for $70/month. Her health has improved and she's off oxygen.",
    { options: ["She's fine", "She's 2 months from full coverage on a pricey plan — and may now qualify for a better day-one plan", "She's lapsed", "She's overinsured"], answer: 1, why: "She's nearly past the waiting period, but her better health may open a cheaper day-one plan with more coverage." },
    { options: ["Qualify her for a day-one plan; if approved, compare value — and never drop the old one until the new one is in force", "Cancel immediately", "Tell her nothing can be done", "Sell term"], answer: 0, why: "Weigh both options honestly, and never leave a gap in coverage." }),
];

/** Score: a scenario counts as correct only when both steps are right. */
export function scoreDrill(results: { need: boolean; pivot: boolean }[]) {
  const correct = results.filter((r) => r.need && r.pivot).length;
  return { correct, total: results.length, percent: results.length ? Math.round((correct / results.length) * 100) : 0 };
}

/** The drill lives on Monday's Needs Analysis day only. */
export function isNeedsAnalysisDay(day: { title?: string | null; day_label?: string | null }) {
  return /needs/i.test(day.title ?? "") && /monday/i.test(day.day_label ?? "");
}
