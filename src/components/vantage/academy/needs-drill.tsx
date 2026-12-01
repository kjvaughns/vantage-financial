import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge, Button, Radio } from "@/components/portal/ui";
import { dailyDrillSet, scoreDrill, type DrillScenario } from "@/lib/needs-drill";

/** Daily two-step Needs Analysis quiz: a fixed set per training day; answer all, then see the graded result. */
export function NeedsDrill({ seed, dayLabel }: { seed: string; dayLabel?: string | null }) {
  const bank = useMemo(() => dailyDrillSet(seed, dayLabel), [seed, dayLabel]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { need?: number; pivot?: number }>>({});
  const [graded, setGraded] = useState(false);
  const sc = bank[index];
  const isDone = (s: DrillScenario) => answers[s.id]?.need !== undefined && answers[s.id]?.pivot !== undefined;
  const allAnswered = bank.every(isDone);
  const pick = (step: "need" | "pivot", n: number) => sc && setAnswers((a) => ({ ...a, [sc.id]: { ...a[sc.id], [step]: n } }));

  if (graded) {
    const results = bank.map((s) => ({ need: answers[s.id]?.need === s.need.answer, pivot: answers[s.id]?.pivot === s.pivot.answer }));
    const r = scoreDrill(results);
    return (
      <div className="space-y-3">
        <div className="rounded-md border border-border bg-muted/30 p-4">
          <p role="status" className="text-lg font-semibold">{r.correct} of {r.total} correct · {r.percent}%</p>
          <p className="text-sm text-muted-foreground">A scenario counts only when both the need and the next move are right.</p>
        </div>
        {bank.map((s, i) => {
          const ok = results[i]!.need && results[i]!.pivot;
          return (
            <div key={s.id} className="space-y-3 rounded-md border border-border p-4 text-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0"><p className="font-semibold">{i + 1}. {s.client}</p><p className="text-muted-foreground">{s.prompt}</p></div>
                <Badge tone={ok ? "green" : "red"}>{ok ? "Correct" : "Review"}</Badge>
              </div>
              {(["need", "pivot"] as const).map((k) => {
                const st = s[k]; const chosen = answers[s.id]?.[k] ?? -1; const right = chosen === st.answer;
                return (
                  <div key={k} className="space-y-1 border-t border-border pt-2">
                    <p className="p-label">{k === "need" ? "Step 1 · Real need" : "Step 2 · Next move"}</p>
                    <p className={right ? "" : "text-muted-foreground line-through"}>{st.options[chosen] ?? "—"}</p>
                    {!right && <p className="font-medium">Correct: {st.options[st.answer]}</p>}
                    <p className="text-muted-foreground">Why: {st.why}</p>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  }
  if (!sc) return null;

  const Options = ({ k }: { k: "need" | "pivot" }) => (
    <div className="space-y-2">
      {sc[k].options.map((o, n) => (
        <div key={o} className={`rounded-md border p-3 ${answers[sc.id]?.[k] === n ? "border-primary bg-primary/10" : "border-border"}`}>
          <Radio name={`drill-${seed}-${sc.id}-${k}`} label={o} checked={answers[sc.id]?.[k] === n} onChange={() => pick(k, n)} />
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5" aria-label={`Scenario ${index + 1} of ${bank.length}`}>
        {bank.map((s, i) => <span key={s.id} className={`h-1.5 flex-1 rounded-full ${i === index ? "bg-primary" : isDone(s) ? "bg-primary/40" : "bg-border"}`} />)}
      </div>
      <div className="rounded-md border border-border bg-muted/30 p-4">
        <p className="p-label mb-1">Scenario {index + 1} of {bank.length}</p>
        <p className="font-semibold">{sc.client}</p>
        <p className="mt-1 text-muted-foreground">{sc.prompt}</p>
      </div>
      <div><div className="p-label mb-2">Step 1 · What's the real need or risk?</div><Options k="need" /></div>
      {answers[sc.id]?.need !== undefined && <div><div className="p-label mb-2">Step 2 · What's the right next move?</div><Options k="pivot" /></div>}
      <div className="flex justify-between gap-2">
        <Button onClick={() => setIndex((i) => i - 1)} disabled={index === 0}><ChevronLeft size={14} /> Previous</Button>
        {index < bank.length - 1
          ? <Button variant="primary" disabled={!isDone(sc)} onClick={() => setIndex((i) => i + 1)}>Next <ChevronRight size={14} /></Button>
          : <Button variant="primary" disabled={!allAnswered} onClick={() => setGraded(true)}>Submit quiz</Button>}
      </div>
    </div>
  );
}
