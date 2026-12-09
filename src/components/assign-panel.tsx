"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { previewAssignment } from "@/lib/actions/tasks";
import type { CandidateView, TaskShape } from "@/lib/assign";
import { fmtHours } from "@/lib/dates";
import { LoadCells, LoadHeader, LoadLegend } from "./load-chart";
import { Initials } from "./ui";

const PARTS: [key: keyof CandidateView["parts"], label: string, weight: number][] = [
  ["capacity", "Capacity", 45],
  ["skill", "Skills", 35],
  ["track", "On time", 10],
  ["fairness", "Fairness", 10],
];

// Four columns from `sm` up: choice, person and reasons, their load line, score.
// On a phone the load line drops to its own full-width row under the person.
const grid = "grid grid-cols-[1.25rem_minmax(0,1fr)_auto] gap-x-3 sm:grid-cols-[1.25rem_minmax(9rem,1.1fr)_minmax(11rem,1.5fr)_4.5rem]";

/**
 * Ranked, explained candidates for a piece of work. Lives inside a form and contributes
 * assigneeId, recommendedId, score and (when the recommendation is overruled) reason.
 * Focusing or hovering a candidate draws the task onto their load line before anything is committed.
 */
export function AssignPanel({
  unitId,
  shape,
  today,
  currentId = "",
  allowNone = true,
}: {
  unitId: string;
  shape: TaskShape;
  today: string;
  /** The present owner, when reassigning. */
  currentId?: string;
  allowNone?: boolean;
}) {
  const [list, setList] = useState<CandidateView[] | null>(null);
  const [wider, setWider] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const [loading, start] = useTransition();
  const touched = useRef(false);
  const key = JSON.stringify([unitId, shape, wider]);

  useEffect(() => {
    if (!unitId || !(shape.estimate > 0)) return;
    const t = setTimeout(() => {
      start(async () => {
        const next = await previewAssignment(unitId, shape, wider);
        setList(next);
        // Follow the recommendation until the manager makes their own choice.
        if (!touched.current) setChosen(next.find((c) => c.id !== currentId)?.id ?? next[0]?.id ?? "");
      });
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const recommended = list?.find((c) => c.id !== currentId) ?? list?.[0];
  const picked = list?.find((c) => c.id === chosen);
  const override = !!picked && !!recommended && picked.id !== recommended.id;
  const shown = peek ?? chosen;
  const days = list?.[0]?.days.map((d) => d.day) ?? [];

  return (
    <div>
      <input type="hidden" name="recommendedId" value={recommended?.id ?? ""} />
      <input type="hidden" name="score" value={picked?.score ?? ""} />

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule px-3.5 py-2">
        <LoadLegend preview />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={wider} onChange={(e) => setWider(e.target.checked)} /> Look across the department
        </label>
      </div>

      {!(shape.estimate > 0) ? (
        <p className="p-3.5 text-sm text-ink-2">Enter an estimate in hours to see who has room for this.</p>
      ) : list === null ? (
        <div className="space-y-px p-3.5" aria-busy="true" aria-label="Ranking candidates">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-14" />)}
        </div>
      ) : list.length === 0 ? (
        <p className="p-3.5 text-sm text-ink-2">Nobody belongs to this unit yet. Try looking across the department, or ask the resource planner for a loan.</p>
      ) : (
        <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} role="radiogroup" aria-label="Who takes this task">
          <div className={`${grid} items-end border-b border-ink px-3.5`}>
            <span />
            <span className="pb-1.5 text-xs font-semibold text-ink-3">Ranked by fit</span>
            <span className="order-4 col-span-3 sm:order-3 sm:col-span-1"><LoadHeader days={days} today={today} /></span>
            <span className="order-3 pb-1.5 text-right text-xs font-semibold text-ink-3 sm:order-4">Score</span>
          </div>
          {list.map((c, i) => {
            const active = shown === c.id;
            const isCurrent = c.id === currentId;
            return (
              <label
                key={c.id}
                className={`${grid} cursor-pointer border-b border-rule px-3.5 py-2.5 ${chosen === c.id ? "bg-plate-wash" : "hover:bg-white"}`}
                onMouseEnter={() => setPeek(c.id)}
                onMouseLeave={() => setPeek(null)}
              >
                <input
                  type="radio"
                  name="assigneeId"
                  value={c.id}
                  checked={chosen === c.id}
                  disabled={isCurrent}
                  onChange={() => {
                    touched.current = true;
                    setChosen(c.id);
                  }}
                  onFocus={() => setPeek(c.id)}
                  onBlur={() => setPeek(null)}
                  className="mt-1.5"
                />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Initials name={c.name} size={24} />
                    <span className="text-sm font-semibold">{c.name}</span>
                    {c.id === recommended?.id && <span className="tag tag-solid">Recommended</span>}
                    {isCurrent && <span className="tag">Current owner</span>}
                  </span>
                  <span className="mt-1 block text-xs leading-snug text-ink-2">
                    {c.reasons.map((r, j) => (
                      // Red is for the line being crossed. Leave in the window is worth seeing, but it is not a limit.
                      <span key={j} className={`block ${j === 0 && c.overBy > 0 ? "font-semibold text-redline-ink" : r.startsWith("On leave") ? "font-semibold text-ink" : ""}`}>{r}</span>
                    ))}
                    {wider && <span className="block text-ink-3">{c.teams.join(", ")}</span>}
                  </span>
                </span>
                <span className="order-4 col-span-3 flex min-w-0 flex-col justify-center max-sm:mt-2 sm:order-3 sm:col-span-1">
                  <LoadCells days={c.days.map((d) => ({ ...d, added: active && !isCurrent ? d.added : 0 }))} today={today} className="border border-l-0 border-rule-strong" />
                  <span className="num mt-1 text-xs text-ink-3">
                    {isCurrent ? (
                      <>{c.pctBefore}% until it is due, this task included</>
                    ) : (
                      <>
                        {c.pctBefore}% now,{" "}
                        <span className={active ? (c.pctAfter > 100 ? "font-semibold text-redline-ink" : "font-semibold text-ink") : ""}>
                          {c.pctAfter > 400 ? "400+" : c.pctAfter}% with this task
                        </span>
                      </>
                    )}
                  </span>
                </span>
                <span className="order-3 text-right sm:order-4">
                  <span className="num block text-xl leading-6 font-bold">{c.score}</span>
                  <span className="mt-1 flex justify-end gap-0.5" aria-hidden>
                    {PARTS.map(([k, label, w]) => (
                      <span key={k} data-tip={`${label}: ${Math.round(c.parts[k] * w)} of ${w}`} className="relative h-4 w-2 border border-rule-strong bg-sheet">
                        <span className="absolute inset-x-0 bottom-0 bg-ink" style={{ height: `${c.parts[k] * 100}%` }} />
                      </span>
                    ))}
                  </span>
                  <span className="sr-only">
                    Rank {i + 1}. {PARTS.map(([k, label, w]) => `${label} ${Math.round(c.parts[k] * w)} of ${w}`).join(", ")}.
                  </span>
                </span>
              </label>
            );
          })}
          {allowNone && (
            <label className={`flex cursor-pointer items-center gap-3 border-b border-rule px-3.5 py-2 text-sm ${chosen === "" ? "bg-plate-wash" : "hover:bg-white"}`}>
              <input type="radio" name="assigneeId" value="" checked={chosen === ""} onChange={() => { touched.current = true; setChosen(""); }} />
              Leave it without an owner for now
            </label>
          )}
          <p className="px-3.5 py-2 text-xs text-ink-3">
            The score is out of 100. The four bars under it are its parts, left to right: free capacity before the due date (45), skill match (35), tasks delivered on time (10), and fairness to people carrying less (10).
          </p>
        </div>
      )}

      {picked && picked.overBy > 0 && (
        <p role="alert" className="flex items-start gap-2 border-t border-redline-ink bg-redline-wash px-3.5 py-2.5 text-sm">
          <TriangleAlert size={15} className="mt-0.5 shrink-0 text-redline-ink" aria-hidden />
          <span>
            This puts {picked.name.split(" ")[0]} <strong>{fmtHours(picked.overBy)}h over the line</strong> before the due date.
            {recommended && recommended.id !== picked.id && recommended.overBy === 0 && <> {recommended.name.split(" ")[0]} has {fmtHours(recommended.free)}h free for it.</>}
            {recommended && recommended.id === picked.id && <> Nobody in this pool can take it without going over: move the date, split the work, or look across the department.</>}
          </span>
        </p>
      )}
      {override && (
        <div className="border-t border-rule-strong px-3.5 py-2.5">
          <label className="label" htmlFor="reason">Why {picked.name.split(" ")[0]} and not {recommended.name.split(" ")[0]}? This is kept with the task.</label>
          <input id="reason" name="reason" required minLength={4} maxLength={200} className="field max-w-xl" placeholder="For example: has the context from the last release" />
        </div>
      )}
    </div>
  );
}
