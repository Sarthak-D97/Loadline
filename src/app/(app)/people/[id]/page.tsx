import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BigLoad } from "@/components/big-load";
import { LoadLegend } from "@/components/load-chart";
import { LoadTable } from "@/components/load-table";
import { TaskTable } from "@/components/task-table";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtHours, fmtRange, fmtShort, fromDay, mondayOf, planningMonday, toDay, today as getToday } from "@/lib/dates";
import { inWindow, parseWorkHours, totals } from "@/lib/engine";
import { buildLoad, onTimeRates } from "@/lib/load";
import { canManageUnit, canSeeUser } from "@/lib/scope";
import { mondaysFrom, personWeekRows } from "@/lib/teamview";
import { LEAVE_LABEL, ROLE_LABEL } from "@/lib/types";
import { listTasks, workCounts } from "@/lib/views";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const u = await db.user.findUnique({ where: { id: (await params).id }, select: { name: true } });
  return { title: u?.name ?? "Person" };
}

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMe();
  const { id } = await params;
  if (!(await canSeeUser(me, id))) notFound();
  const u = await db.user.findUnique({
    where: { id },
    select: {
      id: true, name: true, title: true, role: true, email: true, workHours: true, active: true,
      centre: { select: { name: true } },
      manager: { select: { id: true, name: true } },
      memberships: { select: { share: true, unit: { select: { id: true, name: true } } } },
      skills: { select: { level: true, skill: { select: { name: true } } }, orderBy: { level: "desc" } },
      leaves: { where: { status: { in: ["APPROVED", "PENDING"] }, endDate: { gte: fromDay(getToday()) } }, orderBy: { startDate: "asc" }, take: 4 },
    },
  });
  if (!u) notFound();

  const today = getToday();
  const mon = planningMonday(today);
  const mondays = mondaysFrom(addDays(mondayOf(today), -42), 8);
  const since = addDays(today, -30);
  const [b, rates, counts, flag] = await Promise.all([
    buildLoad([id], mondays[0], addDays(mon, 41)),
    onTimeRates([id]),
    workCounts({ assigneeId: id }, since),
    db.notification.findFirst({ where: { userId: me.id, kind: "LOAD_FLAG", href: `/people/${id}`, readAt: null }, orderBy: { createdAt: "desc" } }),
  ]);
  const loads = b.loads.get(id) ?? [];
  const [open, done] = await Promise.all([
    listTasks({ assigneeId: id, status: { in: ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED"] } }, { bundle: b }),
    listTasks({ assigneeId: id, status: "DONE", completedAt: { gte: fromDay(since) } }, { sort: "recent", take: 30 }),
  ]);
  const week = totals(inWindow(loads, mon, addDays(mon, 6)));
  const over = week.pct > b.rules.overloadPct;
  const history = personWeekRows([{ id, name: u.name, title: "Logged, then planned", role: u.role, share: 100, teams: [] }], b, mondays);
  const canEdit = me.canManage && (await Promise.all(u.memberships.map((m) => canManageUnit(me, m.unit.id)))).some(Boolean);
  const hours = parseWorkHours(u.workHours);
  const rate = rates.get(id);

  return (
    <>
      <TitleBlock
        title={u.name}
        sub={`${u.title || ROLE_LABEL[u.role]}${u.memberships.length ? ` · ${u.memberships.map((m) => (u.memberships.length > 1 ? `${m.unit.name} ${m.share}%` : m.unit.name)).join(", ")}` : ""}${u.active ? "" : " · inactive"}`}
        stats={[
          { label: `Week of ${fmtShort(mon)}`, value: `${week.pct}%`, tone: over ? "over" : undefined },
          { label: over ? "Over the line" : "Free this week", value: `${fmtHours(over ? week.over : week.free)}h`, tone: over ? "over" : undefined },
          { label: "Assigned", value: counts.assigned },
          { label: "Overdue", value: counts.overdue, tone: counts.overdue ? "over" : undefined },
          { label: "On time", value: rate === undefined ? "No history" : `${Math.round(rate * 100)}%`, hint: "Share of completed tasks finished by their due date" },
        ]}
      >
        {canEdit && <Link href="/team/rebalance" className="btn">Rebalance</Link>}
      </TitleBlock>

      {flag && (
        <p role="status" className="mb-4 border border-redline-ink bg-redline-wash px-3.5 py-2.5 text-sm">
          <span className="font-semibold">{u.name.split(" ")[0]} raised a load flag:</span> {flag.body}
        </p>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <Panel title="Load line, next two weeks" aside={<LoadLegend />}>
            <BigLoad days={inWindow(loads, mon, addDays(mon, 13))} today={today} />
          </Panel>
          <Panel title="Eight weeks" aside={<span>Six behind, this week, one ahead</span>}>
            <LoadTable rows={history} days={mondays} today={today} weeks overPct={b.rules.overloadPct} nameLabel="" />
          </Panel>
          <Panel title="Open work" aside={<span className="num">{open.length} · {fmtHours(open.reduce((s, t) => s + t.remaining, 0))}h left</span>}>
            <TaskTable rows={open} today={today} editable={canEdit} empty={<div className="p-3.5"><Empty title="Nothing assigned">Work assigned to {u.name.split(" ")[0]} appears here.</Empty></div>} />
          </Panel>
          <Panel title="Done in the last 30 days" aside={<span className="num">{done.length}</span>}>
            <TaskTable rows={done} today={today} empty={<div className="p-3.5"><Empty title="Nothing finished in the last 30 days">Completed tasks are kept as history.</Empty></div>} />
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Capacity">
            <dl className="text-sm">
              {[
                ["Working hours", ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (hours[i] ? `${d} ${hours[i]}h` : null)).filter(Boolean).join(", ") || "None"],
                ["Per week", `${hours.reduce((s, h) => s + h, 0)}h`],
                ["Centre", u.centre?.name ?? "Not set"],
                ["Reports to", u.manager?.name ?? "Nobody on record"],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 border-b border-rule px-3.5 py-2 last:border-b-0">
                  <dt className="text-ink-3">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Skills">
            {u.skills.length === 0 ? (
              <p className="p-3.5 text-sm text-ink-2">No skills recorded, so skill matching cannot recommend them. An admin can add skills under People.</p>
            ) : (
              <ul className="text-sm">
                {u.skills.map((s) => (
                  <li key={s.skill.name} className="flex items-center justify-between gap-3 border-b border-rule px-3.5 py-1.5 last:border-b-0">
                    <span>{s.skill.name}</span>
                    <span className="flex items-center gap-0.5" role="img" aria-label={`${s.level} of 5`}>
                      {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`size-2 border border-ink ${n <= s.level ? "bg-ink" : ""}`} />)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Time off ahead">
            {u.leaves.length === 0 ? (
              <p className="p-3.5 text-sm text-ink-2">No leave booked.</p>
            ) : (
              <ul className="text-sm">
                {u.leaves.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3 border-b border-rule px-3.5 py-2 last:border-b-0">
                    <span>{LEAVE_LABEL[l.type]}{l.status === "PENDING" && <span className="tag tag-watch ml-2">Pending</span>}</span>
                    <span className="num text-ink-2">{fmtRange(toDay(l.startDate), toDay(l.endDate))}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
