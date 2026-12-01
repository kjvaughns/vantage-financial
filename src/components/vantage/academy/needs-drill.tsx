import { useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { Badge, Button } from "@/components/portal/ui";
import { NEEDS_DRILL, scoreDrill, type DrillScenario } from "@/lib/needs-drill";

type Level = "core" | "advanced";

function shuffleStep(step: DrillScenario["need"]): DrillScenario["need"] {
  const order = step.options.map((_, n) => n).sort(() => Math.random() - 0.5);
  return { ...step, options: order.map((n) => step.options[n]!), answer: order.indexOf(step.answer) };
}

/** Two-step scenario drill: pick the hidden need, then the right pivot, with feedback after each. */
export function NeedsDrill({ mini = false }: { mini?: boolean }) {
  const [level, setLevel] = useState<Level>("core");
  const [round, setRound] = useState(0);
  // Mini mode: 3 random scenarios from the whole bank, fresh each round.
  const bank = useMemo(() => (mini ? [...NEEDS_DRILL].sort(() => Math.random() - 0.5).slice(0, 3) : NEEDS_DRILL.filter((s) => s.level === level)), [level, mini, round]);
  const [i, setI] = useState(0);
  const [needPick, setNeedPick] = useState<number | null>(null);
  const [pivotPick, setPivotPick] = useState<number | null>(null);
  const [results, setResults] = useState<{ need: boolean; pivot: boolean }[]>([]);
  const reset = (l: Level) => { setRound((r) => r + 1); setLevel(l); setI(0); setNeedPick(null); setPivotPick(null); setResults([]); };
  const done = i >= bank.length;
  const raw: DrillScenario | undefined = bank[i];
  // Shuffle answer order per scenario view so the right answer isn't always in the same spot.
  const sc = useMemo(() => (raw ? { ...raw, need: shuffleStep(raw.need), pivot: shuffleStep(raw.pivot) } : undefined), [raw, results.length, level]);

  if (done) {
    const r = scoreDrill(results);
    return (
      <div className="space-y-3 rounded-md border border-border p-4">
        <p className="text-lg font-semibold">{r.correct} of {r.total} fully correct · {r.percent}%</p>
        <p className="text-sm text-muted-foreground">A scenario counts only when both the need and the pivot are right.</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => reset(level)}>Try again</Button>
          {!mini && level === "core" && <Button size="sm" variant="ghost" onClick={() => reset("advanced")}>Try the harder set</Button>}
        </div>
      </div>
    );
  }
  if (!sc) return null;

  const Options = ({ step, pick, onPick }: { step: DrillScenario["need"]; pick: number | null; onPick: (n: number) => void }) => (
    <div className="space-y-2">
      {step.options.map((o, n) => {
        const answered = pick !== null;
        const right = n === step.answer;
        const tone = answered && right ? "var(--p-green)" : answered && n === pick ? "var(--p-red, #e5484d)" : "var(--p-border)";
        return (
          <button key={o} type="button" disabled={answered} onClick={() => onPick(n)}
            className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border px-3 py-2 text-left text-[14px] disabled:cursor-default"
            style={{ borderColor: tone }}>
            <span className="min-w-0">{o}</span>
            {answered && right ? <Check size={14} className="shrink-0 text-[var(--p-green)]" /> : answered && n === pick ? <X size={14} className="shrink-0" /> : null}
          </button>
        );
      })}
      {pick !== null && <p className="rounded-md bg-[var(--p-raised)] p-3 text-[13px]"><span className="font-semibold">{pick === step.answer ? "Correct. " : "Not quite. "}</span>{step.why}</p>}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {!mini && <>
        <Button size="sm" variant={level === "core" ? "primary" : "ghost"} onClick={() => reset("core")}>Core scenarios</Button>
        <Button size="sm" variant={level === "advanced" ? "primary" : "ghost"} onClick={() => reset("advanced")}>Harder scenarios</Button>
        </>}
        <Badge>Scenario {i + 1} of {bank.length}</Badge>
      </div>
      <div className="rounded-md border border-border p-4">
        <p className="font-semibold">{sc.client}</p>
        <p className="mt-1 text-muted-foreground">{sc.prompt}</p>
      </div>
      <div><div className="p-label mb-2">Step 1 · What's the real need or risk?</div><Options step={sc.need} pick={needPick} onPick={setNeedPick} /></div>
      {needPick !== null && <div><div className="p-label mb-2">Step 2 · What's the right next move?</div><Options step={sc.pivot} pick={pivotPick} onPick={setPivotPick} /></div>}
      {pivotPick !== null && (
        <Button size="sm" onClick={() => { setResults((r) => [...r, { need: needPick === sc.need.answer, pivot: pivotPick === sc.pivot.answer }]); setI(i + 1); setNeedPick(null); setPivotPick(null); }}>
          {i + 1 < bank.length ? "Next scenario" : "See results"}
        </Button>
      )}
    </div>
  );
}
