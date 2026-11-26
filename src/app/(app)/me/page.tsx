import { Flag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/form";
import { BigLoad } from "@/components/big-load";
import { LoadLegend } from "@/components/load-chart";
import { TaskTable } from "@/components/task-table";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { raiseLoadFlag } from "@/lib/actions/team";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtHours, fmtLong, fmtRange, fmtShort, fromDay, mondayOf, planningMonday, toDay, today as getToday } from "@/lib/dates";
import { inWindow, totals } from "@/lib/engine";
import { buildLoad } from "@/lib/load";
import { LEAVE_LABEL, LIMIT_KINDS, SHEET_LABEL } from "@/lib/types";
import { listTasks } from "@/lib/views";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage() {
  const me = await requireMe();
  const today = getToday();
  const mon = planningMonday(today);
  const b = await buildLoad([me.id], mon, addDays(mon, 41));
  const loads = b.loads.get(me.id) ?? [];
  const chart = loads.slice(0, 14);
  const week = totals(inWindow(loads, mon, addDays(mon, 6)));
  const todayLoad = loads.find((d) => d.day === today);

  const lastMon = addDays(mondayOf(today), -7);
  const [tasks, lastSheet, alerts, leave, holidays] = await Promise.all([
    listTasks({ assigneeId: me.id, status: { in: ["TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED"] } }, { bundle: b }),
    db.timesheet.findUnique({ where: { userId_weekStart: { userId: me.id, weekStart: fromDay(lastMon) } }, select: { status: true, note: true } }),
    db.notification.findMany({ where: { userId: me.id, readAt: null }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.leave.findMany({ where: { userId: me.id, status: { in: ["APPROVED", "PENDING"] }, endDate: { gte: fromDay(today) } }, orderBy: { startDate: "asc" }, take: 3 }),
    db.holiday.findMany({ where: { date: { gte: fromDay(today), lte: fromDay(addDays(today, 30)) }, OR: [{ centreId: null }, { centreId: me.centreId ?? "-" }] }, orderBy: { date: "asc" }, take: 3 }),
  ]);
  const now = tasks.filter((t) => !t.start || t.start <= today || t.status !== "TODO");
  const later = tasks.filter((t) => !now.includes(t));
  const dueThisWeek = tasks.filter((t) => t.due && t.due <= addDays(mon, 6)).length;
  const sheetOwed = !lastSheet || lastSheet.status === "DRAFT" || lastSheet.status === "RETURNED";
  const over = week.pct > b.rules.overloadPct;

  return (
    <>
      <TitleBlock
        title="Today"
        sub={`${fmtLong(today)}${me.teams.length ? ` · ${me.teams.map((t) => (me.teams.length > 1 ? `${t.name} ${t.share}%` : t.name)).join(", ")}` : ""}`}
        stats={[
          { label: `Week of ${fmtShort(mon)}`, value: `${week.pct}%`, tone: over ? "over" : undefined, hint: `${fmtHours(week.load)}h against ${fmtHours(week.capacity)}h of capacity` },
          { label: over ? "Over the line" : "Free this week", value: `${fmtHours(over ? week.over : week.free)}h`, tone: over ? "over" : undefined },
          { label: "Due this week", value: dueThisWeek },
          { label: "Logged today", value: `${fmtHours(todayLoad?.logged ?? 0)}h` },
        ]}
      >
        {sheetOwed && <Link href={`/me/timesheet?week=${lastMon}`} className="btn btn-plate">Submit last week&rsquo;s timesheet</Link>}
      </TitleBlock>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <Panel title="My load line" aside={<LoadLegend />}>
            <BigLoad days={chart} today={today} />
          </Panel>

          <Panel title="On your plate" aside={<span className="num">{tasks.length} task{tasks.length === 1 ? "" : "s"}</span>}>
            <TaskTable
              rows={[...now, ...later]}
              today={today}
              editable
              log={(t) => !later.includes(t)}
              groupBy={(t) => (later.includes(t) ? "Starting later" : "Now")}
              empty={<div className="p-3.5"><Empty title="Nothing is assigned to you right now">When your lead assigns work it appears here, ordered by what is most at risk.</Empty></div>}
            />
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Needs you" aside={alerts.length ? <Link href="/inbox" className="text-ink">Open inbox</Link> : undefined}>
            {alerts.length === 0 && !sheetOwed ? (
              <p className="p-3.5 text-sm text-ink-2">Nothing is waiting on you.</p>
            ) : (
              <ul>
                {sheetOwed && (
                  <li className="border-b border-rule px-3.5 py-2.5">
                    <p className="text-sm font-semibold">Last week&rsquo;s timesheet: {SHEET_LABEL[lastSheet?.status ?? "DRAFT"].toLowerCase()}</p>
                    {lastSheet?.note && <p className="mt-0.5 text-sm text-ink-2">{lastSheet.note}</p>}
                  </li>
                )}
                {alerts.map((a) => (
                  <li key={a.id} className="border-b border-rule px-3.5 py-2.5 last:border-b-0">
                    <Link href={a.href || "/inbox"} className="block text-sm font-semibold text-ink no-underline hover:underline">
                      {LIMIT_KINDS.includes(a.kind) && <span className="mr-1.5 inline-block size-2 bg-redline align-middle" aria-hidden />}
                      {a.title}
                    </Link>
                    <p className="mt-0.5 text-sm text-ink-2">{a.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Time off ahead">
            {leave.length === 0 && holidays.length === 0 ? (
              <p className="p-3.5 text-sm text-ink-2">No leave or holidays in the next 30 days.</p>
            ) : (
              <ul className="text-sm">
                {holidays.map((h) => (
                  <li key={h.id} className="flex justify-between gap-3 border-b border-rule px-3.5 py-2 last:border-b-0">
                    <span>{h.name}</span>
                    <span className="num text-ink-2">{fmtShort(toDay(h.date))}</span>
                  </li>
                ))}
                {leave.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3 border-b border-rule px-3.5 py-2 last:border-b-0">
                    <span>
                      {LEAVE_LABEL[l.type]}
                      {l.status === "PENDING" && <span className="tag tag-watch ml-2">Pending</span>}
                    </span>
                    <span className="num text-ink-2">{fmtRange(toDay(l.startDate), toDay(l.endDate))}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-rule-strong p-2.5">
              <Link href="/me/leave" className="btn btn-sm">Request leave</Link>
            </div>
          </Panel>

          <Panel title="Too much on your plate?">
            <ActionForm action={raiseLoadFlag} resetOnOk className="space-y-2 p-3.5">
              <p className="text-sm text-ink-2">
                Raise a load flag. Your lead gets it with your load chart attached{over ? `, which shows you ${fmtHours(week.over)}h over this week` : ""}.
              </p>
              <label className="sr-only" htmlFor="flag-note">What is too much</label>
              <textarea id="flag-note" name="note" required minLength={8} maxLength={280} className="field" placeholder="What is too much, in a sentence" />
              <Submit className="btn"><Flag size={14} aria-hidden />Raise a load flag</Submit>
            </ActionForm>
          </Panel>
        </aside>
      </div>
    </>
  );
}
