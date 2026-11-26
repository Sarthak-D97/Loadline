import type { Metadata } from "next";
import { ParamSelect } from "@/components/pickers";
import { Beam, Empty, Panel, PersonLink, TitleBlock } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtFull, fmtHours, fmtRange, today as getToday } from "@/lib/dates";
import { remaining, totals } from "@/lib/engine";
import { buildLoad } from "@/lib/load";
import { scopeUnits, unitMembers } from "@/lib/scope";
import { unitOptions } from "@/lib/teamview";

export const metadata: Metadata = { title: "Skills" };

/** A level from 1 to 5 as five squares, so it reads by shape and not by colour. */
function Level({ level }: { level: number }) {
  return (
    <span className="inline-flex gap-0.5 align-middle">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden className={`size-2 border ${i <= level ? "border-ink bg-ink" : "border-rule-strong"}`} />
      ))}
      <span className="sr-only">{level} of 5</span>
    </span>
  );
}

export default async function SkillsPage({ searchParams }: { searchParams: Promise<{ unit?: string }> }) {
  const me = await requireRole("PLANNER", "ADMIN");
  const sp = await searchParams;
  const today = getToday();
  const end = addDays(today, 27);

  const units = await scopeUnits(me);
  const [b, skills, held, unskilled] = await Promise.all([
    // Work nobody owns yet is demand too, so it is loaded alongside everyone's assigned tasks.
    buildLoad(undefined, today, end, { unassignedIn: units.map((u) => u.id) }),
    db.skill.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.userSkill.findMany({ where: { user: { active: true } }, select: { userId: true, skillId: true, level: true } }),
    db.user.count({ where: { active: true, memberships: { some: {} }, skills: { none: {} } } }),
  ]);

  // Demand: hours left on open tasks due in the window, shared equally between the skills each task needs.
  const demand = new Map<string, number>();
  for (const t of b.tasks) {
    if (!t.due || t.due > end) continue;
    for (const id of t.skillIds) demand.set(id, (demand.get(id) ?? 0) + remaining(t) / t.skillIds.length);
  }
  // Supply: free hours of the people who hold the skill at level 3 or above.
  const free = new Map([...b.loads].map(([id, days]) => [id, totals(days).free]));
  const rows = skills
    .map((s) => {
      const holders = held.filter((h) => h.skillId === s.id);
      const supply = holders.reduce((sum, h) => sum + (h.level >= 3 ? (free.get(h.userId) ?? 0) : 0), 0);
      const need = demand.get(s.id) ?? 0;
      return { ...s, holders: holders.length, demand: need, supply, short: need - supply };
    })
    .filter((r) => r.demand > 0 || r.supply > 0)
    .sort((a, z) => z.short - a.short);
  const isShort = (r: { short: number }) => r.short > 0.05;
  const shortCount = rows.filter(isShort).length;

  const pickable = units.filter((u) => u.type === "DEPARTMENT" || u.type === "TEAM");
  const unit = pickable.find((u) => u.id === sp.unit) ?? pickable.find((u) => u.type === "DEPARTMENT") ?? pickable[0];
  const members = unit ? await unitMembers(unit.path) : [];
  const memberIds = new Set(members.map((m) => m.id));
  const levelOf = new Map(held.filter((h) => memberIds.has(h.userId)).map((h) => [`${h.userId}:${h.skillId}`, h.level]));
  const columns = skills.filter((s) => members.some((m) => levelOf.has(`${m.id}:${s.id}`)));

  return (
    <>
      <TitleBlock
        title="Skills"
        sub={`Supply against demand · ${fmtRange(today, end)}`}
        stats={[
          { label: "Skills tracked", value: skills.length },
          { label: "Skills short", value: shortCount, tone: shortCount ? "over" : undefined, hint: "Skills where open work due in the next four weeks needs more hours than the people who hold them have free" },
          { label: "People with no skills", value: unskilled, hint: "Active people on a team with no skill levels recorded" },
        ]}
      />

      <div className="space-y-4">
        <Panel title="Supply against demand, next four weeks" aside={<span className="num">{rows.length}</span>}>
          {rows.length === 0 ? (
            <div className="p-3.5">
              <Empty title="No skill has supply or demand yet">A skill appears here once someone holds it at level 3 or above, or an open task due in the next four weeks needs it.</Empty>
            </div>
          ) : (
            <>
              <p className="border-b border-rule px-3.5 py-2 text-sm text-ink-2">
                Demand is the hours left on open tasks due by {fmtFull(end)} that need the skill, owned or not. Supply is the free hours of people who hold it at level 3 or above.
              </p>
              <div className="overflow-x-auto">
                <table className="table min-w-[46rem]">
                  <thead>
                    <tr>
                      <th>Skill</th>
                      <th>Category</th>
                      <th className="r">People who hold it</th>
                      <th className="r">Demand</th>
                      <th className="r">Supply</th>
                      <th className="w-[14rem]">Demand against supply</th>
                      <th className="w-[7.5rem]"><span className="sr-only">Shortfall</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap font-semibold">{r.name}</td>
                        <td className="whitespace-nowrap text-ink-2">{r.category}</td>
                        <td className="num r">{r.holders}</td>
                        <td className="num r">{fmtHours(r.demand)}h</td>
                        <td className="num r">{fmtHours(r.supply)}h</td>
                        <td><Beam load={r.demand} capacity={r.supply} /></td>
                        <td className="text-right">{isShort(r) && <span className="tag tag-over">Short by {fmtHours(r.short)}h</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Panel>

        <Panel title="Who knows what" aside={unit && <span className="num">{members.length} people · {columns.length} skills</span>}>
          {!unit ? (
            <div className="p-3.5">
              <Empty title="There are no departments or teams yet">Build the unit tree under Admin, Organization. Each unit&rsquo;s people and their skill levels show here.</Empty>
            </div>
          ) : (
            <>
              <div className="no-print flex flex-wrap items-end gap-3 border-b border-rule-strong px-3.5 py-2.5">
                <ParamSelect name="unit" label="Department or team" value={unit.id} options={unitOptions(pickable)} />
              </div>
              {columns.length === 0 ? (
                <div className="p-3.5">
                  {members.length === 0 ? (
                    <Empty title={`Nobody belongs to ${unit.name} yet`}>Add people to it under Admin, People. Their skill levels will show here.</Empty>
                  ) : (
                    <Empty title={`No skill levels are recorded in ${unit.name}`}>Levels from 1 to 5 show here once they are recorded for the people in this unit.</Empty>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  {/* Separate borders: with collapsed ones the rules do not travel with the sticky column. */}
                  <table className="table border-separate border-spacing-0">
                    <thead>
                      <tr>
                        <th scope="col" className="sticky left-0 z-[1] w-44 min-w-44 max-w-44 border-r border-r-rule-strong bg-sheet">Person</th>
                        {columns.map((s) => <th key={s.id} scope="col" title={s.category}>{s.name}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((m) => (
                        <tr key={m.id}>
                          <th scope="row" className="sticky left-0 z-[1] w-44 min-w-44 max-w-44 border-r border-r-rule-strong border-b-rule bg-sheet py-2 text-sm font-normal text-ink">
                            <PersonLink id={m.id} name={m.name} sub={m.title} />
                          </th>
                          {columns.map((s) => {
                            const level = levelOf.get(`${m.id}:${s.id}`);
                            return <td key={s.id}>{level ? <Level level={level} /> : null}</td>;
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
