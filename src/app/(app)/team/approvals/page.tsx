import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BigLoad } from "@/components/big-load";
import { ActionForm, Submit } from "@/components/form";
import { LoadLegend } from "@/components/load-chart";
import { Empty, Initials, Panel, RiskTag, TitleBlock } from "@/components/ui";
import { decideLeave } from "@/lib/actions/leave";
import { decideSheet } from "@/lib/actions/time";
import { recommendFor } from "@/lib/assign";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, eachDay, fmtDayNum, fmtHours, fmtRange, fmtShort, fmtWeekday, fromDay, toDay, today as getToday } from "@/lib/dates";
import { inWindow, personLoad, remaining, taskRisk, totals } from "@/lib/engine";
import { buildLoad } from "@/lib/load";
import { CATEGORY_LABEL, LEAVE_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Approvals" };

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const me = await requireMe();
  if (me.role === "EXECUTIVE" || me.role === "EMPLOYEE") notFound();
  const today = getToday();
  // Admins can clear anyone's queue; everyone else sees their direct reports.
  const mine = me.role === "ADMIN" ? {} : { user: { managerId: me.id } };

  const [sheets, leaves] = await Promise.all([
    db.timesheet.findMany({ where: { status: "SUBMITTED", ...mine }, orderBy: { submittedAt: "asc" }, select: { id: true, weekStart: true, user: { select: { id: true, name: true, title: true } } } }),
    db.leave.findMany({ where: { status: "PENDING", ...mine }, orderBy: { startDate: "asc" }, select: { id: true, startDate: true, endDate: true, halfDay: true, type: true, reason: true, user: { select: { id: true, name: true, title: true } } } }),
  ]);
  const queue = [
    ...leaves.map((l) => ({ id: `leave:${l.id}`, kind: "Leave", who: l.user.name, when: fmtRange(toDay(l.startDate), toDay(l.endDate)) })),
    ...sheets.map((s) => ({ id: `sheet:${s.id}`, kind: "Timesheet", who: s.user.name, when: `Week of ${fmtShort(toDay(s.weekStart))}` })),
  ];
  const wanted = (await searchParams).item;
  const current = queue.find((q) => q.id === wanted) ?? queue[0];
  const sheet = current?.id.startsWith("sheet:") ? sheets.find((s) => `sheet:${s.id}` === current.id) : undefined;
  const leave = current?.id.startsWith("leave:") ? leaves.find((l) => `leave:${l.id}` === current.id) : undefined;

  return (
    <>
      <TitleBlock
        title="Approvals"
        sub="One at a time. Decide this one and the next moves up."
        stats={[{ label: "Leave requests", value: leaves.length }, { label: "Timesheets", value: sheets.length }]}
      />
      {queue.length === 0 ? (
        <Empty title="Nothing is waiting for you">Leave requests and submitted timesheets from your direct reports arrive here.</Empty>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0">
            {sheet && <SheetReview id={sheet.id} user={sheet.user} weekStart={toDay(sheet.weekStart)} today={today} />}
            {leave && <LeaveReview leave={leave} today={today} />}
          </div>
          <Panel title="Queue" aside={<span className="num">{queue.length}</span>} className="xl:order-last">
            <ol>
              {queue.map((q) => (
                <li key={q.id} className="border-b border-rule last:border-b-0">
                  <Link href={`/team/approvals?item=${q.id}`} aria-current={q.id === current.id ? "true" : undefined} className={`block px-3.5 py-2 text-ink no-underline ${q.id === current.id ? "bg-plate-wash" : "hover:bg-white"}`}>
                    <span className="block truncate text-sm font-semibold">{q.who}</span>
                    <span className="num block text-xs text-ink-2">{q.kind} · {q.when}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      )}
    </>
  );
}

function Who({ user }: { user: { id: string; name: string; title: string } }) {
  return (
    <span className="flex items-center gap-2.5">
      <Initials name={user.name} size={34} />
      <span>
        <Link href={`/people/${user.id}`} className="block font-semibold text-ink no-underline hover:underline">{user.name}</Link>
        <span className="block text-xs text-ink-3">{user.title}</span>
      </span>
    </span>
  );
}

function Decide({ action, idName, id, approve, reject, placeholder }: { action: Parameters<typeof ActionForm>[0]["action"]; idName: string; id: string; approve: string; reject: string; placeholder: string }) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-end gap-2 border-t border-rule-strong p-3.5" noteClassName="w-full">
      <input type="hidden" name={idName} value={id} />
      <label className="min-w-[14rem] flex-1">
        <span className="label">Note to them (needed to {reject.toLowerCase()})</span>
        <input name="note" maxLength={500} className="field" placeholder={placeholder} />
      </label>
      <Submit name="decision" value="reject">{reject}</Submit>
      <Submit name="decision" value="approve" className="btn btn-plate">{approve}</Submit>
    </ActionForm>
  );
}

async function SheetReview({ id, user, weekStart, today }: { id: string; user: { id: string; name: string; title: string }; weekStart: string; today: string }) {
  const weekEnd = addDays(weekStart, 6);
  const days = eachDay(weekStart, weekEnd);
  const [b, entries] = await Promise.all([
    buildLoad([user.id], weekStart, weekEnd),
    db.timeEntry.findMany({ where: { userId: user.id, date: { gte: fromDay(weekStart), lte: fromDay(weekEnd) } }, select: { date: true, hours: true, category: true, task: { select: { key: true, title: true, estimateHours: true } } } }),
  ]);
  const loads = b.loads.get(user.id) ?? [];
  // The week is in the past, so its load is what was logged.
  const chart = loads.map((d) => ({ ...d, load: d.logged }));
  const t = totals(chart);
  const rows = new Map<string, { label: string; sub: string; href?: string; by: Record<string, number> }>();
  for (const e of entries) {
    const k = e.task?.key ?? `cat:${e.category}`;
    const r = rows.get(k) ?? rows.set(k, { label: e.task?.title ?? CATEGORY_LABEL[e.category ?? "ADMIN"] ?? "Other", sub: e.task?.key ?? "Not on a task", href: e.task ? `/tasks/${e.task.key}` : undefined, by: {} }).get(k)!;
    const d = toDay(e.date);
    r.by[d] = (r.by[d] ?? 0) + e.hours;
  }
  const overDays = chart.filter((d) => d.capacity > 0 && d.load > d.capacity + 0.05).length;
  const emptyDays = chart.filter((d) => d.capacity > 0 && d.load === 0 && d.day <= today).length;

  return (
    <Panel title={`Timesheet, week of ${fmtRange(weekStart, weekEnd)}`} aside={<LoadLegend />}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule p-3.5">
        <Who user={user} />
        <p className="num text-sm">
          <span className="text-xl font-bold">{fmtHours(t.load)}h</span> logged against {fmtHours(t.capacity)}h of capacity
          {overDays > 0 && <span className="tag tag-over ml-2">{overDays} day{overDays === 1 ? "" : "s"} over the line</span>}
          {emptyDays > 0 && <span className="tag tag-ink ml-2">{emptyDays} working day{emptyDays === 1 ? "" : "s"} empty</span>}
        </p>
      </div>
      <BigLoad days={chart} today={addDays(weekEnd, 1)} />
      <div className="overflow-x-auto border-t border-rule-strong">
        <table className="table min-w-[40rem]">
          <thead>
            <tr>
              <th>Logged against</th>
              {days.map((d) => <th key={d} className="r w-12">{fmtWeekday(d)} {fmtDayNum(d)}</th>)}
              <th className="r w-14">Total</th>
            </tr>
          </thead>
          <tbody>
            {[...rows.values()].map((r) => (
              <tr key={r.sub + r.label}>
                <td className="max-w-[22rem]">
                  {r.href ? <Link href={r.href} className="block truncate font-semibold text-ink no-underline hover:underline">{r.label}</Link> : <span className="block truncate font-semibold">{r.label}</span>}
                  <span className="num text-xs text-ink-3">{r.sub}</span>
                </td>
                {days.map((d) => <td key={d} className="num r">{r.by[d] ? fmtHours(r.by[d]) : ""}</td>)}
                <td className="num r font-semibold">{fmtHours(Object.values(r.by).reduce((s, h) => s + h, 0))}h</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Decide action={decideSheet} idName="sheetId" id={id} approve="Approve timesheet" reject="Return" placeholder="What needs correcting" />
    </Panel>
  );
}

async function LeaveReview({ leave, today }: { leave: { id: string; startDate: Date; endDate: Date; halfDay: boolean; type: string; reason: string; user: { id: string; name: string; title: string } }; today: string }) {
  const start = toDay(leave.startDate);
  const end = toDay(leave.endDate);
  const from = today;
  const to = addDays(end > today ? end : today, 21);
  const b = await buildLoad([leave.user.id], from, to);
  const person = b.people.get(leave.user.id);
  const tasks = b.tasksBy.get(leave.user.id) ?? [];
  if (!person) return null;

  // What their load line looks like if this is approved.
  const away = { ...person, leaves: [...person.leaves, { start, end, halfDay: leave.halfDay }] };
  const after = personLoad(away, tasks, b.logged.get(leave.user.id) ?? new Map(), b.days, b.hol, today);
  const lost = inWindow(b.loads.get(leave.user.id) ?? [], start, end).reduce((s, d) => s + d.capacity, 0) - inWindow(after, start, end).reduce((s, d) => s + d.capacity, 0);
  const hit = tasks
    .map((t) => ({ t, before: b.risk(t), now: taskRisk(t, away, tasks, b.hol, today) }))
    .filter((x) => x.now.risk === "AT_RISK" && x.before.risk !== "AT_RISK" && x.before.risk !== "OVERDUE")
    .slice(0, 4);
  const units = await db.orgUnit.findMany({ where: { id: { in: [...new Set(hit.map((h) => h.t.unitId))] } }, select: { id: true, path: true } });
  const cover = await Promise.all(
    hit.map(async ({ t }) => {
      const unit = units.find((u) => u.id === t.unitId);
      if (!unit) return null;
      const recs = await recommendFor(unit, { estimate: remaining(t), start: t.start, due: t.due, skillIds: t.skillIds }, false);
      return recs.find((r) => r.id !== leave.user.id && r.overBy === 0) ?? null;
    }),
  );
  // Two weeks around the leave: a few days of lead-in when it is far enough ahead.
  const first = addDays(start, -4) > today ? addDays(start, -4) : today;
  const shown = inWindow(after, first, addDays(first, 13));

  return (
    <Panel title={`${LEAVE_LABEL[leave.type]}, ${fmtRange(start, end)}${leave.halfDay ? " (half day)" : ""}`} aside={<LoadLegend />}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule p-3.5">
        <Who user={leave.user} />
        <p className="text-sm text-ink-2">{leave.reason ? `"${leave.reason}"` : "No reason given."}</p>
      </div>
      <p className="border-b border-rule px-3.5 py-2 text-sm">
        If approved, <span className="num font-semibold">{fmtHours(lost)}h</span> of capacity comes off their load line. This is how those two weeks would look:
      </p>
      <BigLoad days={shown} today={today} />
      <div className="border-t border-rule-strong p-3.5">
        <h3 className="text-sm font-bold">Handover</h3>
        {hit.length === 0 ? (
          <p className="mt-1 text-sm text-ink-2">Nothing slips. Everything they owe still fits in the capacity they have left before each due date.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {hit.map(({ t, now }, i) => (
              <li key={t.id} className="text-sm">
                <Link href={`/tasks/${t.key}`} className="font-semibold text-ink no-underline hover:underline">{t.title}</Link> <span className="num text-xs text-ink-3">{t.key}</span> <RiskTag risk="AT_RISK" />
                <span className="block text-ink-2">
                  {now.reason}.{" "}
                  {cover[i] ? (
                    <>
                      <span className="font-semibold text-ink">{cover[i]!.name}</span> has {fmtHours(cover[i]!.free)}h free for it. <Link href={`/tasks/${t.key}#assign`} className="text-ink">Reassign</Link>
                    </>
                  ) : (
                    "Nobody in the team has room for it: move the date or ask the planner for a loan."
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Decide action={decideLeave} idName="leaveId" id={leave.id} approve="Approve leave" reject="Decline" placeholder="Why it cannot be approved" />
    </Panel>
  );
}
