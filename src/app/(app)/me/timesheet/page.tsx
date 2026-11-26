import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { TimesheetGrid, type SheetRow } from "@/components/timesheet-grid";
import { Panel, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtDayNum, fmtHours, fmtRange, fmtWeekday, fromDay, mondayOf, toDay, today as getToday } from "@/lib/dates";
import { spread, totals } from "@/lib/engine";
import { buildLoad } from "@/lib/load";
import { CATEGORY_LABEL, SHEET_LABEL, TIME_CATEGORIES } from "@/lib/types";

export const metadata: Metadata = { title: "Timesheet" };

export default async function TimesheetPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const me = await requireMe();
  const today = getToday();
  const wanted = (await searchParams).week;
  const weekStart = mondayOf(wanted && /^\d{4}-\d{2}-\d{2}$/.test(wanted) && !Number.isNaN(Date.parse(wanted)) ? wanted : today);
  const weekEnd = addDays(weekStart, 6);

  const [b, entries, sheet] = await Promise.all([
    buildLoad([me.id], weekStart, weekEnd),
    db.timeEntry.findMany({
      where: { userId: me.id, date: { gte: fromDay(weekStart), lte: fromDay(weekEnd) } },
      select: { taskId: true, category: true, date: true, hours: true, task: { select: { id: true, key: true, title: true } } },
    }),
    db.timesheet.findUnique({ where: { userId_weekStart: { userId: me.id, weekStart: fromDay(weekStart) } }, include: { approver: { select: { name: true } } } }),
  ]);
  const person = b.people.get(me.id)!;
  const loads = b.loads.get(me.id)!;
  const status = sheet?.status ?? "DRAFT";

  const rows = new Map<string, SheetRow>();
  const row = (key: string, label: string, sub: string, href?: string) => rows.get(key) ?? rows.set(key, { key, label, sub, href, hours: {}, plan: {} }).get(key)!;
  // Open work that was in play this week, with what the plan says for each day (planned from Monday).
  for (const t of b.tasksBy.get(me.id) ?? []) {
    if (t.status === "BACKLOG" || (t.start && t.start > weekEnd)) continue;
    const r = row(t.id, t.title, t.key, `/tasks/${t.key}`);
    for (const [d, h] of spread(t, person, b.hol, weekStart)) if (d >= weekStart && d <= weekEnd) r.plan[d] = h;
  }
  for (const e of entries) {
    const d = toDay(e.date);
    const r = e.task ? row(e.task.id, e.task.title, e.task.key, `/tasks/${e.task.key}`) : null;
    if (r) r.hours[d] = (r.hours[d] ?? 0) + e.hours;
  }
  const categories: SheetRow[] = TIME_CATEGORIES.map((c) => ({ key: `cat:${c}`, label: CATEGORY_LABEL[c], sub: "", hours: {}, plan: {} }));
  for (const e of entries) {
    if (e.taskId) continue;
    const c = categories.find((x) => x.key === `cat:${e.category}`) ?? categories[0];
    const d = toDay(e.date);
    c.hours[d] = (c.hours[d] ?? 0) + e.hours;
  }

  const logged = entries.reduce((s, e) => s + e.hours, 0);
  const cap = totals(loads).capacity;
  const isCurrent = weekStart === mondayOf(today);

  return (
    <>
      <TitleBlock
        title="Timesheet"
        sub={`Week of ${fmtRange(weekStart, weekEnd)}`}
        stats={[
          { label: "Logged", value: `${fmtHours(logged)}h` },
          { label: "Capacity", value: `${fmtHours(cap)}h` },
          { label: "Status", value: <span className="text-lg">{SHEET_LABEL[status]}</span>,  },
        ]}
      >
        <Link href={`/me/timesheet?week=${addDays(weekStart, -7)}`} className="btn" aria-label="Previous week"><ChevronLeft size={15} aria-hidden />Previous</Link>
        {!isCurrent && <Link href="/me/timesheet" className="btn">This week</Link>}
        {weekStart < mondayOf(today) && <Link href={`/me/timesheet?week=${addDays(weekStart, 7)}`} className="btn" aria-label="Next week">Next<ChevronRight size={15} aria-hidden /></Link>}
      </TitleBlock>

      {status === "RETURNED" && sheet?.note && (
        <p role="status" className="mb-4 border border-ink bg-sheet px-3.5 py-2.5 text-sm">
          <span className="font-semibold">Returned by {sheet.approver?.name ?? "your approver"}:</span> {sheet.note}
        </p>
      )}

      <Panel title="Hours by day" aside={status === "APPROVED" && sheet?.approver ? <span>Approved by {sheet.approver.name}</span> : undefined}>
        <TimesheetGrid
          key={`${weekStart}:${status}`}
          weekStart={weekStart}
          status={status}
          tasks={[...rows.values()]}
          categories={categories}
          days={loads.map((d) => ({ day: d.day, weekday: fmtWeekday(d.day), date: fmtDayNum(d.day), capacity: d.capacity, future: d.day > today, off: d.holiday ? "H" : d.leave === "full" ? "L" : null }))}
        />
      </Panel>
    </>
  );
}
