"use client";

import { Wand2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import type { FormState } from "@/lib/actions/shared";
import { recallWeek, saveWeek, submitWeek, type WeekCell } from "@/lib/actions/time";
import { ActionForm, FormNote, Submit } from "./form";

export interface SheetDay {
  day: string;
  weekday: string;
  date: string;
  capacity: number;
  future: boolean;
  off: "H" | "L" | null;
}
export interface SheetRow {
  key: string;
  label: string;
  sub: string;
  href?: string;
  hours: Record<string, number>;
  /** What the plan says for each day, for "Fill from plan". */
  plan: Record<string, number>;
}

const fmt = (n: number) => (n ? (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, "")) : "");
const parse = (s: string) => {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function TimesheetGrid({ weekStart, days, tasks, categories, status }: { weekStart: string; days: SheetDay[]; tasks: SheetRow[]; categories: SheetRow[]; status: string }) {
  const rows = useMemo(() => [...tasks, ...categories], [tasks, categories]);
  const initial = useMemo(() => {
    const m: Record<string, string> = {};
    for (const r of rows) for (const d of days) if (r.hours[d.day]) m[`${r.key}|${d.day}`] = fmt(r.hours[d.day]);
    return m;
  }, [rows, days]);
  const [cells, setCells] = useState(initial);
  const [note, setNote] = useState<FormState>(null);
  const [saving, startSave] = useTransition();
  const locked = status === "SUBMITTED" || status === "APPROVED";
  // Compared by value, not by key order: filled cells are appended to the object, saved ones come back in grid order.
  const sig = (m: Record<string, string>) => Object.entries(m).filter(([, v]) => parse(v) > 0).map(([k, v]) => `${k}=${parse(v)}`).sort().join("|");
  const dirty = sig(cells) !== sig(initial);

  const value = (row: string, day: string) => parse(cells[`${row}|${day}`] ?? "");
  const dayTotal = (day: string) => rows.reduce((s, r) => s + value(r.key, day), 0);
  const rowTotal = (row: string) => days.reduce((s, d) => s + value(row, d.day), 0);
  const total = days.reduce((s, d) => s + dayTotal(d.day), 0);
  const capacity = days.reduce((s, d) => s + d.capacity, 0);
  const canFill = !locked && tasks.some((r) => days.some((d) => !d.future && r.plan[d.day] && !value(r.key, d.day)));

  const fill = () => {
    setCells((c) => {
      const next = { ...c };
      for (const r of tasks) {
        for (const d of days) {
          const k = `${r.key}|${d.day}`;
          const planned = Math.round((r.plan[d.day] ?? 0) * 2) / 2;
          if (!d.future && planned > 0 && !parse(next[k] ?? "")) next[k] = fmt(planned);
        }
      }
      return next;
    });
    setNote({ ok: "Filled the empty cells from your plan. Correct anything that differs, then save." });
  };

  const save = () =>
    startSave(async () => {
      const out: WeekCell[] = [];
      for (const r of rows) for (const d of days) if (value(r.key, d.day) > 0) out.push({ row: r.key, day: d.day, hours: value(r.key, d.day) });
      setNote(await saveWeek(weekStart, out));
    });

  // The task column stays put while the days scroll sideways on a narrow screen.
  const pinCol = "max-lg:sticky max-lg:left-0 max-lg:z-[1] max-lg:w-[8.75rem] max-lg:max-w-[8.75rem] max-lg:min-w-[8.75rem] max-lg:!px-2.5 max-lg:border-r max-lg:border-r-rule-strong max-lg:bg-sheet";

  const body = (list: SheetRow[]) =>
    list.map((r) => (
      <tr key={r.key}>
        <td className={`${pinCol} lg:max-w-[20rem]`}>
          {r.href ? (
            <Link href={r.href} className="block font-semibold text-ink no-underline hover:underline max-lg:line-clamp-2 lg:truncate">{r.label}</Link>
          ) : (
            <span className="block font-semibold max-lg:line-clamp-2 lg:truncate">{r.label}</span>
          )}
          {r.sub && <span className="num text-xs text-ink-3">{r.sub}</span>}
        </td>
        {days.map((d) => (
          <td key={d.day} className={`!px-0 text-center lg:!px-1 ${d.off ? "hatch-off" : ""}`}>
            <input
              inputMode="decimal"
              aria-label={`${r.label}, ${d.weekday} ${d.date}`}
              value={cells[`${r.key}|${d.day}`] ?? ""}
              disabled={locked || d.future}
              onChange={(e) => {
                const v = e.target.value.replace(/[^0-9.,]/g, "").slice(0, 5);
                setCells((c) => ({ ...c, [`${r.key}|${d.day}`]: v }));
                setNote(null);
              }}
              onBlur={(e) => setCells((c) => ({ ...c, [`${r.key}|${d.day}`]: fmt(Math.min(24, Math.round(parse(e.target.value) * 4) / 4)) }))}
              className="field num mx-auto h-7 w-[2.375rem] !px-0 text-center lg:w-12 lg:!px-1"
            />
          </td>
        ))}
        <td className="num r font-semibold">{fmt(rowTotal(r.key)) || "0"}h</td>
      </tr>
    ));

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="table min-w-[30.5rem] lg:min-w-[46rem]">
          <thead>
            <tr>
              <th className={pinCol}>Task</th>
              {days.map((d) => (
                <th key={d.day} className="w-[2.625rem] !px-0 !text-center lg:w-16 lg:!px-2.5">
                  <span className="block">{d.weekday}</span>
                  <span className="num block text-sm font-semibold text-ink">{d.date}</span>
                </th>
              ))}
              <th className="r w-14 lg:w-16">Total</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 && (
              <tr><td colSpan={days.length + 2} className="text-ink-2">No tasks were assigned to you this week. Log time that was not on a task below.</td></tr>
            )}
            {body(tasks)}
            <tr><td className={`!border-b-ink !pb-1 !pt-4 text-xs font-semibold text-ink-3 ${pinCol}`}>Not on a task</td><td colSpan={days.length + 1} className="!border-b-ink" /></tr>
            {body(categories)}
          </tbody>
          <tfoot>
            <tr>
              <td className={`font-semibold ${pinCol}`}>Logged</td>
              {days.map((d) => {
                const t = dayTotal(d.day);
                return <td key={d.day} className={`num text-center font-semibold ${t > d.capacity + 0.01 && d.capacity > 0 ? "text-redline-ink" : ""}`}>{fmt(t) || "0"}</td>;
              })}
              <td className="num r font-bold">{fmt(total) || "0"}h</td>
            </tr>
            <tr>
              <td className={`text-ink-3 ${pinCol}`}>Capacity</td>
              {days.map((d) => <td key={d.day} className="num text-center text-ink-3">{d.off ?? (fmt(d.capacity) || "0")}</td>)}
              <td className="num r text-ink-3">{fmt(capacity) || "0"}h</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="flex flex-wrap items-start gap-2 border-t border-rule-strong p-3">
        {locked ? (
          status === "SUBMITTED" ? (
            <ActionForm action={recallWeek} noteClassName="mt-2">
              <input type="hidden" name="weekStart" value={weekStart} />
              <Submit>Recall to edit</Submit>
            </ActionForm>
          ) : (
            <p className="text-sm text-ink-2">This week is approved and closed.</p>
          )
        ) : (
          <>
            <button type="button" className="btn" onClick={fill} disabled={!canFill}><Wand2 size={14} aria-hidden />Fill from plan</button>
            <button type="button" className="btn" onClick={save} disabled={!dirty || saving} data-pending={saving}>{saving ? "Saving" : "Save"}</button>
            <ActionForm action={submitWeek} noteClassName="mt-2">
              <input type="hidden" name="weekStart" value={weekStart} />
              <Submit className="btn btn-plate" disabled={dirty || total === 0}>Submit week for approval</Submit>
            </ActionForm>
            {dirty && <p className="self-center text-sm text-ink-2">Save your changes before submitting.</p>}
          </>
        )}
        {note && <div className="w-full"><FormNote state={note} /></div>}
      </div>
    </div>
  );
}
