import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LoadTable } from "@/components/load-table";
import { Due } from "@/components/task-table";
import { Empty, Meter, Panel, PersonLink, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtHours, fmtRange, fmtShort, fromDay, mondayOf, toDay, today as getToday } from "@/lib/dates";
import { fairnessIndex, totals } from "@/lib/engine";
import { buildLoad } from "@/lib/load";
import { unitMembers } from "@/lib/scope";
import { byWeek, mondaysFrom, personRows, unitWeekRow } from "@/lib/teamview";

export const metadata: Metadata = { title: "Pulse" };

const PAST_WEEKS = 4;

function parseMeta(meta: string | null): { override?: boolean; score?: number; rebalance?: boolean } {
  try {
    return meta ? JSON.parse(meta) : {};
  } catch {
    return {};
  }
}

export default async function PulsePage() {
  const me = await requireMe();
  if (!me.wide) notFound();

  const today = getToday();
  const mondays = mondaysFrom(addDays(mondayOf(today), -7 * PAST_WEEKS), 8);
  const thisMonday = mondays[PAST_WEEKS];
  const lastSunday = addDays(mondays[7], 6);
  const units = await db.orgUnit.findMany({ orderBy: { path: "asc" }, select: { id: true, name: true, type: true, path: true } });
  const centres = units.filter((u) => u.type === "CENTRE");
  const departments = units.filter((u) => u.type === "DEPARTMENT");

  const [b, everyone, centreMembers, departmentMembers, projects, doneCounts, assignments] = await Promise.all([
    // Unowned tasks carry no load, but an overdue task with no owner is still overdue.
    buildLoad(undefined, mondays[0], lastSunday, { unassignedIn: units.map((u) => u.id) }),
    unitMembers("/"),
    Promise.all(centres.map((c) => unitMembers(c.path))),
    Promise.all(departments.map((d) => unitMembers(d.path))),
    db.project.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true, dueDate: true, owner: { select: { name: true } } } }),
    db.task.groupBy({ by: ["projectId"], where: { status: "DONE", projectId: { not: null } }, _count: true }),
    db.taskEvent.findMany({
      where: { type: "ASSIGNED", toValue: { not: null }, createdAt: { gte: fromDay(addDays(today, -30)) } },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true, toValue: true, note: true, meta: true, actor: { select: { name: true } }, task: { select: { key: true } } },
    }),
  ]);
  const { overloadPct, underloadPct } = b.rules;

  // This week, person by person.
  const week = personRows(everyone, b, thisMonday, addDays(thisMonday, 6));
  const org = totals(week);
  const over = week.filter((p) => p.pct > overloadPct);
  const room = week.filter((p) => p.capacity > 0 && p.pct < underloadPct);
  const evenness = fairnessIndex(week.filter((p) => p.capacity > 0).map((p) => p.pct));
  const risky = new Set(b.tasks.filter((t) => ["OVERDUE", "AT_RISK"].includes(b.risk(t).risk)).map((t) => t.id));

  const centreRows = centres.map((c, i) => unitWeekRow(c, centreMembers[i], b, mondays, `/team?unit=${c.id}`, `${centreMembers[i].length} people`));
  const departmentRows = departments
    .map((d, i) => unitWeekRow(d, departmentMembers[i], b, mondays, `/team?unit=${d.id}`, centres.find((c) => d.path.startsWith(c.path))?.name))
    .sort((a, z) => z.pct - a.pct);

  const doneBy = new Map(doneCounts.map((r) => [r.projectId, r._count]));
  const projectRows = projects
    .map((p) => {
      const open = b.tasks.filter((t) => t.projectId === p.id);
      const bad = open.filter((t) => risky.has(t.id)).length;
      return { ...p, open: open.length, bad, done: doneBy.get(p.id) ?? 0, atRisk: open.length > 0 && bad / open.length >= 0.25 };
    })
    .sort((a, z) => Number(z.atRisk) - Number(a.atRisk) || z.bad - a.bad);

  // shortcut: this page loads four past weeks, so a sustained-overload rule longer than that is judged on four;
  // widen the range above if the rule is ever raised past four weeks.
  const need = Math.max(1, Math.min(b.rules.sustainedWeeks, PAST_WEEKS));
  const sustained = everyone
    .flatMap((m) => {
      const past = byWeek(b.loads.get(m.id) ?? [], mondays, today).slice(0, PAST_WEEKS).reverse();
      let streak = 0;
      while (streak < past.length && past[streak].capacity > 0 && totals([past[streak]]).pct > overloadPct) streak++;
      if (streak < need) return [];
      return [{ ...m, streak, over: past.slice(0, streak).reduce((s, w) => s + w.load - w.capacity, 0) / streak }];
    })
    .sort((a, z) => z.over - a.over);

  // Rebalance moves carry no recommendation, so they are not counted as decisions for or against one.
  const decided = assignments.map((e) => ({ ...e, meta: parseMeta(e.meta) })).filter((e) => !e.meta.rebalance);
  const overrides = decided.filter((e) => e.meta.override);
  const overridePct = decided.length ? Math.round((overrides.length / decided.length) * 100) : 0;

  return (
    <>
      <TitleBlock
        title="Pulse"
        sub={`Organization health · ${fmtRange(mondays[0], lastSunday)}`}
        stats={[
          { label: "Utilization this week", value: `${org.pct}%`, tone: org.pct > overloadPct ? "over" : undefined, hint: "Logged hours for past days, planned hours from today, against capacity" },
          { label: "Over the line", value: `${over.length} of ${week.length}`, tone: over.length ? "over" : undefined, hint: `People above ${overloadPct}% this week` },
          { label: "Under-used", value: room.length, hint: `People below ${underloadPct}% this week, the under-use rule` },
          { label: "Overdue or at risk", value: risky.size, tone: risky.size ? "over" : undefined },
          { label: "Evenness", value: evenness.toFixed(2), hint: "1.00 means the load is spread perfectly evenly across people" },
        ]}
      >
        <Link href="/pulse/staffing" className="btn">Staffing cases</Link>
      </TitleBlock>

      <div className="space-y-4">
        <Panel title="By centre" aside={<span className="num">{centreRows.length}</span>}>
          {centreRows.length === 0 ? (
            <div className="p-3.5">
              <Empty title="No centres are set up">Add centres under Admin, Organization. Each one appears here with its load week by week.</Empty>
            </div>
          ) : (
            <LoadTable rows={centreRows} days={mondays} today={today} overPct={overloadPct} weeks nameLabel="Centre" />
          )}
        </Panel>

        <Panel title="By department" aside="Highest utilization first">
          {departmentRows.length === 0 ? (
            <div className="p-3.5">
              <Empty title="No departments are set up">Add departments under a centre in Admin, Organization. They are ranked here by utilization over these eight weeks.</Empty>
            </div>
          ) : (
            <LoadTable rows={departmentRows} days={mondays} today={today} overPct={overloadPct} weeks nameLabel="Department" />
          )}
        </Panel>

        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title="Projects" aside={<span className="num">{projectRows.filter((p) => p.atRisk).length} of {projectRows.length} at risk</span>} className="min-w-0 xl:col-span-2">
            {projectRows.length === 0 ? (
              <div className="p-3.5">
                <Empty title="No active projects">Active projects appear here with their progress. One is marked at risk when a quarter or more of its open tasks are overdue or at risk.</Empty>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table min-w-[44rem]">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Owner</th>
                      <th>Due</th>
                      <th className="r">Open tasks</th>
                      <th className="r">Overdue or at risk</th>
                      <th className="w-[12rem]">Done</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projectRows.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <Link href={`/projects/${p.id}`} className="font-semibold text-ink no-underline hover:underline">{p.name}</Link>
                          {p.atRisk && <span className="tag tag-over ml-2">At risk</span>}
                        </td>
                        <td className="whitespace-nowrap">{p.owner?.name ?? <span className="text-ink-3">No owner</span>}</td>
                        <td><Due due={p.dueDate ? toDay(p.dueDate) : null} today={today} /></td>
                        <td className="r num">{p.open}</td>
                        <td className={`r num ${p.bad ? "font-semibold text-redline-ink" : ""}`}>{p.bad}</td>
                        <td>
                          <span className="num block whitespace-nowrap text-xs text-ink-2">{p.done} of {p.done + p.open} tasks</span>
                          <span className="mt-1 block"><Meter value={p.done} total={p.done + p.open} /></span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Sustained overload" aside={<span className="num">{sustained.length}</span>} className="min-w-0">
            {sustained.length === 0 ? (
              <div className="p-3.5">
                <Empty title={`Nobody has been over the line ${need} weeks running`}>
                  People appear here when their logged hours pass their capacity in each of the last {need} full weeks.
                </Empty>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table min-w-[26rem]">
                  <thead>
                    <tr>
                      <th>Person</th>
                      <th className="r">Weeks running</th>
                      <th className="r">Over, a week</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sustained.map((p) => (
                      <tr key={p.id}>
                        <td><PersonLink id={p.id} name={p.name} sub={p.teams.join(", ")} /></td>
                        <td className="r num whitespace-nowrap">{p.streak}{p.streak === PAST_WEEKS ? " or more" : ""}</td>
                        <td className="r num whitespace-nowrap font-semibold text-redline-ink">{fmtHours(p.over)}h over</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel
            title="Override ledger, last 30 days"
            aside={decided.length > 0 && <span className="text-right"><span className="num">{overrides.length} of {decided.length}</span> assignments overruled the recommendation (<span className="num">{overridePct}%</span>)</span>}
            className="min-w-0"
          >
            {overrides.length === 0 ? (
              <div className="p-3.5">
                <Empty title="No recommendation was overruled in the last 30 days">
                  When a manager assigns a task to someone other than the recommended person, the choice and its reason are recorded here.
                </Empty>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table min-w-[34rem]">
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Task</th>
                      <th>Decided by</th>
                      <th>Went to</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overrides.slice(0, 10).map((e) => (
                      <tr key={e.id}>
                        <td className="num whitespace-nowrap">{fmtShort(toDay(e.createdAt))}</td>
                        <td><Link href={`/tasks/${e.task.key}`} className="num whitespace-nowrap font-semibold text-ink no-underline hover:underline">{e.task.key}</Link></td>
                        <td className="whitespace-nowrap">{e.actor?.name ?? <span className="text-ink-3">Unknown</span>}</td>
                        <td className="whitespace-nowrap">{e.toValue}</td>
                        <td className="text-ink-2">{e.note ?? <span className="text-ink-3">No reason given</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
