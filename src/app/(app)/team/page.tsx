import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LoadLegend } from "@/components/load-chart";
import { LoadTable } from "@/components/load-table";
import { ParamSelect } from "@/components/pickers";
import { Due, TaskTable } from "@/components/task-table";
import { Empty, Panel, RiskTag, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtHours, fmtRange, mondayOf, planningMonday, today as getToday } from "@/lib/dates";
import { fairnessIndex } from "@/lib/engine";
import { buildLoad } from "@/lib/load";
import { resolveUnit, unitMembers } from "@/lib/scope";
import { personRows, unitOptions, unitRow } from "@/lib/teamview";
import { UNIT_LABEL } from "@/lib/types";
import { listTasks } from "@/lib/views";

export const metadata: Metadata = { title: "Load" };

export default async function TeamLoadPage({ searchParams }: { searchParams: Promise<{ unit?: string; from?: string; sort?: string }> }) {
  const me = await requireMe();
  const sp = await searchParams;
  const scope = await resolveUnit(me, sp.unit);
  if (!scope) notFound();
  const { unit, units } = scope;

  const today = getToday();
  const from = sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) && !Number.isNaN(Date.parse(sp.from)) ? mondayOf(sp.from) : planningMonday(today);
  const to = addDays(from, 13);
  const days = Array.from({ length: 14 }, (_, i) => addDays(from, i));

  const members = await unitMembers(unit.path);
  const ids = members.map((m) => m.id);
  const children = units.filter((u) => u.parentId === unit.id);
  const subtree = units.filter((u) => u.path.startsWith(unit.path)).map((u) => u.id);

  const [b, flags, pendingSheets, pendingLeave, tasks] = await Promise.all([
    buildLoad(ids, from < today ? from : today, addDays(to > today ? to : today, 28), { unassignedIn: subtree }),
    db.notification.findMany({ where: { userId: me.id, kind: "LOAD_FLAG", readAt: null }, orderBy: { createdAt: "desc" }, take: 3 }),
    db.timesheet.count({ where: { status: "SUBMITTED", user: { managerId: me.id } } }),
    db.leave.count({ where: { status: "PENDING", user: { managerId: me.id } } }),
    listTasks({ unitId: { in: subtree }, status: { in: ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED"] } }, { take: 600 }),
  ]);

  const people = personRows(members, b, from, to);
  const sorted = sp.sort === "name" ? people : [...people].sort((a, z) => z.pct - a.pct);
  const whole = unitRow(unit, members, b, from, to, "#");
  const over = people.filter((p) => p.pct > b.rules.overloadPct);
  const under = people.filter((p) => p.capacity > 0 && p.pct < b.rules.underloadPct);
  const fairness = fairnessIndex(people.filter((p) => p.capacity > 0).map((p) => p.pct));
  const childMembers = await Promise.all(children.map((c) => unitMembers(c.path)));
  const rollup = children.map((c, i) => unitRow(c, childMembers[i], b, from, to, `/team?unit=${c.id}&from=${from}`, `${UNIT_LABEL[c.type]} · ${childMembers[i].length} people`));

  const unowned = tasks.filter((t) => !t.assignee).slice(0, 5);
  const everyRisky = tasks.filter((t) => t.assignee && (t.risk.risk === "OVERDUE" || t.risk.risk === "AT_RISK"));
  const allRisky = everyRisky.length;
  const risky = everyRisky.slice(0, 8);
  const canAct = me.canManage;
  const q = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ unit: unit.id, from, ...(sp.sort ? { sort: sp.sort } : {}), ...extra });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return `/team?${p}`;
  };
  const isOver = whole.pct > b.rules.overloadPct;

  return (
    <>
      <TitleBlock
        title={unit.name}
        sub={`${UNIT_LABEL[unit.type]} load · ${fmtRange(from, to)}`}
        stats={[
          { label: "Capacity", value: `${fmtHours(Math.round(whole.capacity))}h`, hint: "Working hours after leave and holidays, weighted by each person's share in this unit" },
          { label: "Committed", value: `${fmtHours(Math.round(whole.load))}h`, hint: "Logged hours for past days, planned hours from today" },
          { label: "Utilization", value: `${whole.pct}%`, tone: isOver ? "over" : undefined },
          { label: "Over the line", value: `${over.length} of ${people.length}`, tone: over.length ? "over" : undefined },
          { label: "Evenness", value: fairness.toFixed(2), hint: "1.00 means the load is spread perfectly evenly across people" },
        ]}
      >
        {units.length > 1 && <ParamSelect name="unit" label="Scope" value={unit.id} options={unitOptions(units)} />}
        {canAct && <Link href={`/team/tasks/new?unit=${unit.id}`} className="btn btn-plate"><Plus size={15} aria-hidden />Assign work</Link>}
      </TitleBlock>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          {rollup.length > 0 && (
            <Panel title={`Units in ${unit.name}`} aside={<span className="num">{rollup.length}</span>}>
              <LoadTable rows={rollup} days={days} today={today} overPct={b.rules.overloadPct} nameLabel="Unit" />
            </Panel>
          )}
          <Panel
            title="People"
            aside={
              <>
                <LoadLegend />
                <span className="no-print flex items-center gap-1">
                  <Link href={q({ from: addDays(from, -7) })} className="btn btn-sm" aria-label="One week earlier"><ChevronLeft size={14} aria-hidden /></Link>
                  <Link href={q({ from: planningMonday(today) })} className="btn btn-sm">Now</Link>
                  <Link href={q({ from: addDays(from, 7) })} className="btn btn-sm" aria-label="One week later"><ChevronRight size={14} aria-hidden /></Link>
                  <Link href={q({ sort: sp.sort === "name" ? "" : "name" })} className="btn btn-sm">{sp.sort === "name" ? "Sort by load" : "Sort by name"}</Link>
                </span>
              </>
            }
          >
            {sorted.length === 0 ? (
              <div className="p-3.5">
                <Empty title="Nobody belongs to this unit yet">Add people to it under Admin, People. Their capacity and work will show here.</Empty>
              </div>
            ) : (
              <LoadTable rows={sorted} days={days} today={today} overPct={b.rules.overloadPct} />
            )}
          </Panel>

          <Panel title="Deadlines at risk" aside={<Link href={`/team/tasks?unit=${unit.id}&risk=1`} className="text-ink">All {allRisky}</Link>}>
            <TaskTable
              rows={risky}
              today={today}
              owner
              reason
              empty={<p className="p-3.5 text-sm text-ink-2">Every owned task fits in its owner&rsquo;s capacity before it is due.</p>}
            />
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Needs a decision">
            {flags.length + unowned.length + over.length + pendingSheets + pendingLeave === 0 ? (
              <p className="p-3.5 text-sm text-ink-2">Nothing needs you right now. Nobody is over the line and every task due soon has an owner.</p>
            ) : (
              <ul className="decisions">
                {flags.map((f) => (
                  <li key={f.id} className="border-b border-rule px-3.5 py-2.5">
                    <p className="text-sm font-semibold"><span className="mr-1.5 inline-block size-2 bg-redline align-middle" aria-hidden />{f.title}</p>
                    <p className="mt-0.5 text-sm text-ink-2">{f.body}</p>
                    <Link href={f.href} className="btn btn-sm btn-plate mt-2">See their load</Link>
                  </li>
                ))}
                {unowned.map((t) => (
                  <li key={t.id} className="border-b border-rule px-3.5 py-2.5">
                    <p className="text-sm font-semibold">{t.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
                      <span>No owner · {fmtHours(t.estimate)}h ·</span> <Due due={t.due} today={today} /> <RiskTag risk={t.risk.risk} reason={t.risk.reason} />
                    </p>
                    {canAct && <Link href={`/tasks/${t.key}#assign`} className="btn btn-sm btn-plate mt-2">Find an owner</Link>}
                  </li>
                ))}
                {over.length > 0 && (
                  <li className="border-b border-rule px-3.5 py-2.5">
                    <p className="text-sm font-semibold">{over.length} {over.length === 1 ? "person is" : "people are"} over the line</p>
                    <p className="mt-0.5 text-sm text-ink-2">{over.slice(0, 3).map((p) => `${p.name.split(" ")[0]} ${p.pct}%`).join(", ")}{over.length > 3 ? ` and ${over.length - 3} more` : ""}. {under.length ? `${under.length} ${under.length === 1 ? "has" : "have"} room.` : ""}</p>
                    {canAct && <Link href={`/team/rebalance?unit=${unit.id}`} className="btn btn-sm btn-plate mt-2">Propose a rebalance</Link>}
                  </li>
                )}
                {pendingSheets + pendingLeave > 0 && (
                  <li className="px-3.5 py-2.5">
                    <p className="text-sm font-semibold">{pendingSheets + pendingLeave} approval{pendingSheets + pendingLeave === 1 ? "" : "s"} waiting</p>
                    <p className="mt-0.5 text-sm text-ink-2">{pendingSheets} timesheet{pendingSheets === 1 ? "" : "s"}, {pendingLeave} leave request{pendingLeave === 1 ? "" : "s"}.</p>
                    <Link href="/team/approvals" className="btn btn-sm btn-plate mt-2">Review</Link>
                  </li>
                )}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
