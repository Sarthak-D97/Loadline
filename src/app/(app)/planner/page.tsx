import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LoadTable } from "@/components/load-table";
import { ParamSelect } from "@/components/pickers";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { addDays, fmtHours, fmtRange, mondayOf, today as getToday } from "@/lib/dates";
import { totals } from "@/lib/engine";
import { buildLoad } from "@/lib/load";
import { resolveUnit, unitMembers } from "@/lib/scope";
import { mondaysFrom, personWeekRows, unitOptions, unitWeekRow } from "@/lib/teamview";
import { UNIT_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Capacity" };

export default async function CapacityPage({ searchParams }: { searchParams: Promise<{ unit?: string }> }) {
  const me = await requireRole("PLANNER", "ADMIN");
  const scope = await resolveUnit(me, (await searchParams).unit);
  if (!scope) notFound();
  const { unit, units } = scope;

  const today = getToday();
  const mondays = mondaysFrom(mondayOf(today), 8);
  const last = addDays(mondays[7], 6);
  const children = units.filter((u) => u.parentId === unit.id);
  const [members, ...childMembers] = await Promise.all([unit, ...children].map((u) => unitMembers(u.path)));
  const b = await buildLoad(members.map((m) => m.id), mondays[0], last);

  const whole = unitWeekRow(unit, members, b, mondays, "#");
  // The same tolerance the chart uses before it hatches a week.
  const weeksOver = whole.days.filter((d) => d.load > d.capacity + 0.05).length;
  const rollup = children.map((c, i) =>
    unitWeekRow(c, childMembers[i], b, mondays, `/planner?unit=${c.id}`, `${UNIT_LABEL[c.type]} · ${childMembers[i].length} ${childMembers[i].length === 1 ? "person" : "people"}`),
  );
  const people = personWeekRows(members, b, mondays).sort((a, z) => z.pct - a.pct);
  const overNow = people.filter((p) => totals([p.days[0]]).pct > b.rules.overloadPct).length;
  const cut = people.length > 60;

  return (
    <>
      <TitleBlock
        title="Capacity"
        sub={`${unit.name} · eight weeks, ${fmtRange(mondays[0], last)}`}
        stats={[
          { label: "Capacity", value: `${fmtHours(Math.round(whole.capacity))}h`, hint: "Working hours over the eight weeks after leave and holidays, weighted by each person's share in this unit" },
          { label: "Committed", value: `${fmtHours(Math.round(whole.load))}h`, hint: "Logged hours for past days, planned hours from today" },
          { label: "Utilization", value: `${whole.pct}%`, tone: whole.pct > b.rules.overloadPct ? "over" : undefined },
          { label: "Weeks over the line", value: `${weeksOver} of 8`, tone: weeksOver ? "over" : undefined, hint: "Weeks in which this unit's committed hours are more than its capacity" },
          { label: "Over this week", value: `${overNow} of ${people.length}`, tone: overNow ? "over" : undefined },
        ]}
      >
        <ParamSelect name="unit" label="Scope" value={unit.id} options={unitOptions(units)} />
      </TitleBlock>

      <div className="space-y-4">
        {rollup.length > 0 && (
          <Panel title={`Units in ${unit.name}`} aside={<span className="num">{rollup.length}</span>}>
            <LoadTable rows={rollup} days={mondays} today={today} overPct={b.rules.overloadPct} weeks nameLabel="Unit" />
          </Panel>
        )}
        <Panel title="People" aside={<span className="num">{people.length}</span>}>
          {people.length === 0 ? (
            <div className="p-3.5">
              <Empty title="Nobody belongs to this unit yet">Add people to it under Admin, People. Their capacity and work will show here week by week.</Empty>
            </div>
          ) : cut ? (
            <>
              <p className="border-b border-rule px-3.5 py-2 text-sm text-ink-2">
                {unit.name} has {people.length} people. Showing the 30 most loaded and the 15 least loaded. Choose a smaller unit in Scope to see everyone.
              </p>
              <LoadTable rows={people.slice(0, 30)} days={mondays} today={today} overPct={b.rules.overloadPct} weeks nameLabel="Most loaded" />
              <div className="border-t border-rule-strong">
                <LoadTable rows={people.slice(-15)} days={mondays} today={today} overPct={b.rules.overloadPct} weeks nameLabel="Least loaded" />
              </div>
            </>
          ) : (
            <LoadTable rows={people} days={mondays} today={today} overPct={b.rules.overloadPct} weeks />
          )}
        </Panel>
      </div>
    </>
  );
}
