"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fmtHours, fmtShort, isWeekend, type Day } from "@/lib/dates";
import { LoadCells, LoadHeader, LoadLegend, type ChartDay } from "./load-chart";

// A sample team. Hours per working day across two weeks; capacity is 8 unless they are away.
// Working day 6 is a public holiday; Sahil is on leave for the last three.
const TEAM: { name: string; role: string; hours: number[]; leave?: number[] }[] = [
  { name: "Kabir", role: "Backend", hours: [8, 9, 8.5, 10.5, 11, 10, 0, 11.5, 10, 9.5] },
  { name: "Arjun", role: "Full-stack", hours: [7, 7.5, 8, 7, 6.5, 7.5, 0, 7, 6.5, 7] },
  { name: "Sahil", role: "Backend", hours: [6.5, 7, 7, 6, 7, 11, 0, 0, 0, 0], leave: [7, 8, 9] },
  { name: "Tanvi", role: "Full-stack", hours: [7, 6.5, 7, 3, 2.5, 2, 0, 2.5, 2, 3] },
];
const HOLIDAY = 6;
const TODAY = 3; // the sample's "today" is the fourth working day
const TASK = { title: "Fix payment webhook mismatch", hours: 12, due: 8 }; // due on working day 8
const BEST = 3;

function build(person: (typeof TEAM)[number], days: Day[], assign: boolean) {
  let w = -1;
  const rows = days.map((day): ChartDay & { w: number } => {
    if (isWeekend(day)) return { day, capacity: 0, load: 0, logged: 0, leave: null, holiday: false, w: -1 };
    w++;
    const leave = person.leave?.includes(w) ? ("full" as const) : null;
    const holiday = w === HOLIDAY;
    const load = person.hours[w] ?? 0;
    return { day, capacity: holiday || leave ? 0 : 8, load, logged: load, leave, holiday, w };
  });
  // The task's hours are spread evenly over the person's working days from tomorrow to the due date.
  const window = rows.filter((d) => d.w > TODAY && d.w <= TASK.due && d.capacity > 0);
  const free = window.reduce((s, d) => s + Math.max(0, d.capacity - d.load), 0);
  const cap = window.reduce((s, d) => s + d.capacity, 0);
  const load = window.reduce((s, d) => s + d.load, 0);
  if (assign && window.length) for (const d of window) d.added = TASK.hours / window.length;
  return {
    rows,
    free,
    over: Math.max(0, TASK.hours - free),
    before: cap ? Math.round((load / cap) * 100) : 0,
    after: cap ? Math.round(((load + TASK.hours) / cap) * 100) : 0,
    away: rows.filter((d) => d.w > TODAY && d.w <= TASK.due && d.leave).length,
  };
}

/**
 * The product's central move, as a toy: pick who takes a 12-hour task and watch their load line
 * redraw before anything is committed. On first view it walks through the team once and settles
 * on the person with room; after that the visitor drives.
 */
export function SampleAssign({ days, phoneFrom = 3, phoneTo = 10 }: { days: Day[]; phoneFrom?: number; phoneTo?: number }) {
  const [shown, setShown] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const [run, setRun] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const today = days.filter((d) => !isWeekend(d))[TODAY];
  const due = days.filter((d) => !isWeekend(d))[TASK.due];
  const active = shown ?? picked;

  // The walk-through: each person in turn, ending on the one who fits. Starts once on screen.
  useEffect(() => {
    const el = root.current;
    if (touched || !el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      if (still) return setPicked(BEST); // no walk-through, just the answer
      [0, 1, 2, 3].forEach((i) => timers.push(setTimeout(() => setShown(i), 1200 + i * 1250)));
      timers.push(setTimeout(() => (setShown(null), setPicked(BEST)), 1200 + 4 * 1250));
    }, { threshold: 0.5 });
    io.observe(el);
    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [touched, run]);

  const take = () => {
    if (!touched) {
      setTouched(true);
      setShown(null);
    }
  };
  const result = active === null ? null : build(TEAM[active], days, true);
  const person = active === null ? null : TEAM[active];

  const chart = (from: number, to: number, className: string) => {
    const span = days.slice(from, to + 1);
    return (
      <div className={className}>
        <div className="grid grid-cols-[5.25rem_minmax(0,1fr)] border-b border-ink">
          <div className="flex items-end px-3 pb-1.5 text-xs font-semibold text-ink-3">Who takes it?</div>
          <LoadHeader days={span} today={today} />
        </div>
        <div role="radiogroup" aria-label={`Who should take "${TASK.title}"`}>
          {TEAM.map((p, i) => {
            const r = build(p, days, active === i);
            const on = active === i;
            return (
              <button
                key={p.name}
                type="button"
                role="radio"
                aria-checked={picked === i}
                aria-label={`${p.name}, ${p.role}`}
                // Radio group keyboard pattern: one tab stop, arrows move and select.
                tabIndex={(picked ?? 0) === i ? 0 : -1}
                onKeyDown={(e) => {
                  const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
                  if (!step) return;
                  e.preventDefault();
                  const n = (i + step + TEAM.length) % TEAM.length;
                  take();
                  setPicked(n);
                  e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[n]?.focus();
                }}
                onPointerEnter={() => (take(), setShown(i))}
                onPointerLeave={() => setShown(null)}
                onFocus={() => (take(), setShown(i))}
                onBlur={() => setShown(null)}
                onClick={() => (take(), setPicked(i))}
                className={`grid w-full grid-cols-[5.25rem_minmax(0,1fr)] border-b border-rule text-left transition-colors last:border-b-0 ${on ? (i === BEST ? "bg-plate-wash" : "bg-white") : "hover:bg-white/70"}`}
              >
                <span className="flex flex-col justify-center px-3 leading-tight">
                  <span className="text-sm font-semibold">{p.name}</span>
                  <span className="text-xs text-ink-3">{p.role}</span>
                </span>
                <LoadCells days={r.rows.slice(from, to + 1)} today={today} />
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div ref={root} className="max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="inline-flex items-center gap-2 border border-ink bg-sheet px-2.5 py-1.5 text-sm">
          <span className="size-2.5 bg-plate ring-1 ring-ink" aria-hidden />
          <span className="font-semibold">{TASK.title}</span>
          <span className="num text-ink-2">· {TASK.hours}h · due {fmtShort(due)}</span>
        </span>
        <span className="text-xs text-ink-3">Point at a person to see the task on their load line.</span>
      </div>

      <div className="overflow-hidden border border-ink bg-sheet">
        {chart(phoneFrom, phoneTo, "sm:hidden")}
        {chart(0, days.length - 1, "max-sm:hidden")}
        <div className="flex min-h-[3.25rem] items-center gap-3 border-t border-ink px-3 py-2" aria-live="polite">
          {result && person ? (
            <p key={`${active}`} className="form-note text-sm">
              {result.over > 0 ? (
                <>
                  <span className="font-semibold">{person.name}</span>{" "}
                  <span className="font-semibold text-redline-ink">would go {fmtHours(result.over)}h over the line</span>
                  {result.away ? `, and is on leave ${result.away} of those days` : ""}.{" "}
                  <span className="num text-ink-2">
                    {result.before}% of capacity before it is due, {result.after}% with this task.
                  </span>
                </>
              ) : (
                <>
                  <span className="font-semibold">{person.name}</span> has {fmtHours(result.free)}h free before it is due, <span className="font-semibold">so it fits.</span>{" "}
                  <span className="num text-ink-2">
                    {result.before}% now, {result.after}% with this task.
                  </span>
                </>
              )}
              {active === BEST && <span className="tag tag-solid ml-2 align-middle">Recommended</span>}
            </p>
          ) : (
            <p className="text-sm text-ink-3">Nobody picked yet.</p>
          )}
          {touched && (
            <button type="button" className="btn btn-sm btn-quiet ml-auto shrink-0" onClick={() => (setTouched(false), setPicked(null), setRun((n) => n + 1))}>
              <RotateCcw size={13} aria-hidden /> Replay
            </button>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <LoadLegend preview />
        <span className="text-xs text-ink-3">Sample team, two weeks</span>
      </div>
    </div>
  );
}
