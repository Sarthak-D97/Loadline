import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/form";
import { ParamSelect } from "@/components/pickers";
import { Empty, Panel, Pct, TitleBlock } from "@/components/ui";
import { applyRebalance } from "@/lib/actions/team";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, eachDay, fmtHours, fmtRange, fmtShort, today as getToday } from "@/lib/dates";
import { fairnessIndex, proposeRebalance, totals } from "@/lib/engine";
import { buildLoad } from "@/lib/load";
import { resolveUnit, unitMembers } from "@/lib/scope";
import { unitOptions } from "@/lib/teamview";

export const metadata: Metadata = { title: "Rebalance" };

export default async function RebalancePage({ searchParams }: { searchParams: Promise<{ unit?: string; applied?: string }> }) {
  const me = await requireMe();
  if (!me.canManage) notFound();
  const sp = await searchParams;
  const applied = Number(sp.applied) > 0 ? Math.min(99, Math.floor(Number(sp.applied))) : 0;
  const scope = await resolveUnit(me, sp.unit);
  if (!scope) notFound();
  const { unit, units } = scope;
  const today = getToday();
  const to = addDays(today, 13);
  const days = eachDay(today, to);

  const members = await unitMembers(unit.path);
  const ids = members.map((m) => m.id);
  const subtree = new Set(units.filter((u) => u.path.startsWith(unit.path)).map((u) => u.id));
  const [b, skills] = await Promise.all([
    buildLoad(ids, today, to),
    db.userSkill.findMany({ where: { userId: { in: ids } }, select: { userId: true, skillId: true, level: true } }),
  ]);
  const skillsBy = new Map<string, Map<string, number>>(ids.map((id) => [id, new Map()]));
  for (const s of skills) skillsBy.get(s.userId)!.set(s.skillId, s.level);

  const moves = proposeRebalance(
    ids.map((id) => ({ person: b.people.get(id)!, skills: skillsBy.get(id)!, logged: b.logged.get(id)! })),
    b.tasks.filter((t) => t.assigneeId),
    days,
    b.hol,
    today,
    b.rules.overloadPct,
    90,
    (t) => subtree.has(t.unitId), // only this unit's own work is ours to move
  );

  const name = new Map(members.map((m) => [m.id, m.name]));
  const taskBy = new Map(b.tasks.map((t) => [t.id, t]));
  const before = new Map(ids.map((id) => [id, totals(b.loads.get(id) ?? []).pct]));
  const after = new Map(before);
  for (const m of moves) {
    after.set(m.fromId, m.fromAfter);
    after.set(m.toId, m.toAfter);
  }
  const overBefore = [...before.values()].filter((p) => p > b.rules.overloadPct).length;
  const overAfter = [...after.values()].filter((p) => p > b.rules.overloadPct).length;
  const moved = moves.reduce((s, m) => s + m.hours, 0);

  return (
    <>
      <TitleBlock
        title="Rebalance"
        sub={`${unit.name} · ${fmtRange(today, to)}`}
        stats={[
          { label: "Over the line now", value: overBefore, tone: overBefore ? "over" : undefined },
          { label: "After these moves", value: overAfter, tone: overAfter ? "over" : undefined },
          { label: "Hours moved", value: `${fmtHours(moved)}h` },
          { label: "Evenness", value: `${fairnessIndex([...before.values()]).toFixed(2)} to ${fairnessIndex([...after.values()]).toFixed(2)}`, hint: "1.00 means the load is spread perfectly evenly" },
        ]}
      >
        {units.length > 1 && <ParamSelect name="unit" label="Scope" value={unit.id} options={unitOptions(units)} />}
      </TitleBlock>

      {applied > 0 && (
        <p role="status" className="mb-4 flex items-center gap-2 border border-ink bg-sheet px-3.5 py-2.5 text-sm font-medium">
          <Check size={15} strokeWidth={2} aria-hidden />
          Applied {applied} move{applied === 1 ? "" : "s"}. Each is in its task&rsquo;s history and both people have been told.
        </p>
      )}

      {moves.length === 0 ? (
        <Empty
          title={overBefore === 0 ? "Nobody is over the line" : "No move would help without overloading someone else"}
          action={overBefore > 0 ? <Link href="/team/requests" className="btn">Ask the planner for a loan</Link> : <Link href={`/team?unit=${unit.id}`} className="btn">Back to the load chart</Link>}
        >
          {overBefore === 0
            ? "The next two weeks fit within everyone's capacity, so there is nothing to move."
            : "The people who are over have work that has already started, or nobody with the right skills has room. Move a due date, or borrow someone from another team."}
        </Empty>
      ) : (
        <Panel title="Proposed moves" aside={<span>Only work that has not started is moved, and nobody is filled past 90%.</span>}>
          <ActionForm action={applyRebalance} noteClassName="border-t border-rule-strong px-3.5 py-2.5">
            <input type="hidden" name="unit" value={unit.id} />
            <div className="overflow-x-auto">
              <table className="table min-w-[52rem]">
                <thead>
                  <tr>
                    <th className="w-8"><span className="sr-only">Apply</span></th>
                    <th>Task</th>
                    <th className="r">Hours</th>
                    <th>From</th>
                    <th>To</th>
                    <th className="r">Skill match</th>
                  </tr>
                </thead>
                <tbody>
                  {moves.map((m) => {
                    const t = taskBy.get(m.taskId)!;
                    return (
                      <tr key={m.taskId}>
                        <td><input type="checkbox" name="move" value={`${m.taskId}:${m.toId}`} defaultChecked aria-label={`Move ${t.title} to ${name.get(m.toId)}`} /></td>
                        <td className="max-w-[24rem]">
                          <Link href={`/tasks/${t.key}`} className="block truncate font-semibold text-ink no-underline hover:underline">{t.title}</Link>
                          <span className="num text-xs text-ink-3">{t.key}{t.due && <> · due {fmtShort(t.due)}</>}</span>
                        </td>
                        <td className="num r font-semibold">{fmtHours(m.hours)}h</td>
                        <td>
                          <Link href={`/people/${m.fromId}`} className="font-semibold text-ink no-underline hover:underline">{name.get(m.fromId)}</Link>
                          <span className="block text-xs text-ink-2"><Pct value={m.fromBefore} over={b.rules.overloadPct} /> to <Pct value={m.fromAfter} over={b.rules.overloadPct} /></span>
                        </td>
                        <td>
                          <Link href={`/people/${m.toId}`} className="font-semibold text-ink no-underline hover:underline">{name.get(m.toId)}</Link>
                          <span className="block text-xs text-ink-2"><Pct value={m.toBefore} over={b.rules.overloadPct} /> to <Pct value={m.toAfter} over={b.rules.overloadPct} /></span>
                        </td>
                        <td className="num r">{Math.round(m.skillMatch * 100)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-rule-strong p-3.5">
              <Submit className="btn btn-plate">Apply the ticked moves</Submit>
              <p className="text-sm text-ink-2">Each move is recorded in the task&rsquo;s history and both people are told.</p>
            </div>
          </ActionForm>
        </Panel>
      )}
    </>
  );
}
