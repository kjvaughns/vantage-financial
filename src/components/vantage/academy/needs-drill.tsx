import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { Badge, Button, Radio } from "@/components/portal/ui";
import { NEEDS_DRILL, scoreDrill, type DrillScenario, type DrillStep } from "@/lib/needs-drill";

type Level = "core" | "advanced";

function shuffleStep(step: DrillStep): DrillStep {
  const order = step.options.map((_, n) => n).sort(() => Math.random() - 0.5);
  return { ...step, options: order.map((n) => step.options[n]!), answer: order.indexOf(step.answer) };
}

/** Two-step scenario quiz: answer every scenario first, then see the graded result with correct answers and why. */
export function NeedsDrill({ mini = false }: { mini?: boolean }) {
  const [level, setLevel] = useState<Level>("core");
  const [round, setRound] = useState(0);
  const bank = useMemo(() => {
    const pool = mini ? [...NEEDS_DRILL].sort(() => Math.random() - 0.5).slice(0, 5) : NEEDS_DRILL.filter((s) => s.level === level);
    return pool.map((s): DrillScenario => ({ ...s, need: shuffleStep(s.need), pivot: shuffleStep(s.pivot) }));
  }, [level, mini, round]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { need?: number; pivot?: number }>>({});
  const [graded, setGraded] = useState(false);
  const reset = (l: Level) => { setRound((r) => r + 1); setLevel(l); setIndex(0); setAnswers({}); setGraded(false); };
  const sc = bank[index];
  const isDone = (s: DrillScenario) => answers[s.id]?.need !== undefined && answers[s.id]?.pivot !== undefined;
  const allAnswered = bank.every(isDone);
  const pick = (step: "need" | "pivot", n: number) => sc && setAnswers((a) => ({ ...a, [sc.id]: { ...a[sc.id], [step]: n } }));

  if (graded) {
    const results = bank.map((s) => ({ need: answers[s.id]?.need === s.need.answer, pivot: answers[s.id]?.pivot === s.pivot.answer }));
    const r = scoreDrill(results);
    return (
      <div className="space-y-4">
        <p role="status" className="font-semibold">{r.correct} of {r.total} fully correct · {r.percent}%</p>
        <p className="text-sm text-muted-foreground">A scenario counts only when both the need and the next move are right.</p>
        {bank.map((s, i) => (
          <div key={s.id} className="space-y-2 border-b border-border pb-3 text-sm">
            <div className="flex items-start gap-2"><Badge tone={results[i]!.need && results[i]!.pivot ? "green" : "red"}>{results[i]!.need && results[i]!.pivot ? "Correct" : "Review"}</Badge><p className="font-medium">{i + 1}. {s.client} — {s.prompt}</p></div>
            {(["need", "pivot"] as const).map((k) => {
              const st = s[k]; const chosen = answers[s.id]?.[k] ?? -1; const ok = chosen === st.answer;
              return (
                <div key={k} className="pl-1">
                  <p className="p-label">{k === "need" ? "Step 1 · Real need" : "Step 2 · Next move"} · {ok ? "Correct" : "Wrong"}</p>
                  <p className="text-muted-foreground">Your answer: {st.options[chosen] ?? "—"}</p>
                  {!ok && <p>Correct answer: {st.options[st.answer]}</p>}
                  <p className="mt-1 text-muted-foreground">{st.why}</p>
                </div>
              );
            })}
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => reset(level)}><RotateCcw size={14} /> {mini ? "Try 5 new scenarios" : "Retake quiz"}</Button>
          {!mini && level === "core" && <Button variant="ghost" onClick={() => reset("advanced")}>Try the harder set</Button>}
        </div>
      </div>
    );
  }
  if (!sc) return null;

  const Options = ({ k }: { k: "need" | "pivot" }) => (
    <div className="space-y-2">
      {sc[k].options.map((o, n) => (
        <div key={o} className={`rounded-md border p-3 ${answers[sc.id]?.[k] === n ? "border-primary bg-primary/10" : "border-border"}`}>
          <Radio name={`drill-${sc.id}-${k}-${round}`} label={o} checked={answers[sc.id]?.[k] === n} onChange={() => pick(k, n)} />
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {!mini && <>
          <Button size="sm" variant={level === "core" ? "primary" : "ghost"} onClick={() => reset("core")}>Core scenarios</Button>
          <Button size="sm" variant={level === "advanced" ? "primary" : "ghost"} onClick={() => reset("advanced")}>Harder scenarios</Button>
        </>}
        <Badge>Scenario {index + 1} of {bank.length}</Badge>
      </div>
      <div className="rounded-md border border-border p-4">
        <p className="font-semibold">{sc.client}</p>
        <p className="mt-1 text-muted-foreground">{sc.prompt}</p>
      </div>
      <div><div className="p-label mb-2">Step 1 · What's the real need or risk?</div><Options k="need" /></div>
      <div><div className="p-label mb-2">Step 2 · What's the right next move?</div><Options k="pivot" /></div>
      <div className="flex flex-wrap justify-between gap-2">
        <Button onClick={() => setIndex((i) => i - 1)} disabled={index === 0}><ChevronLeft size={14} /> Previous</Button>
        {index < bank.length - 1
          ? <Button variant="primary" disabled={!isDone(sc)} onClick={() => setIndex((i) => i + 1)}>Next <ChevronRight size={14} /></Button>
          : <Button variant="primary" disabled={!allAnswered} onClick={() => setGraded(true)}>Submit quiz</Button>}
      </div>
    </div>
  );
}
