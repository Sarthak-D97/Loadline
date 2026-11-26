import type { Metadata } from "next";
import Link from "next/link";
import { LoadLegend } from "@/components/load-chart";
import { LoadTable } from "@/components/load-table";
import { ParamSelect } from "@/components/pickers";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtHours, fmtRange, today as getToday } from "@/lib/dates";
import { buildLoad } from "@/lib/load";
import { scopeUnits } from "@/lib/scope";
import { personRows } from "@/lib/teamview";

export const metadata: Metadata = { title: "Bench" };

/** Someone has room when less than this share of their next two weeks is committed. */
const ROOM_PCT = 80;

export default async function BenchPage({ searchParams }: { searchParams: Promise<{ skill?: string; centre?: string; level?: string }> }) {
  const me = await requireRole("PLANNER", "ADMIN");
  const sp = await searchParams;
  const today = getToday();
  const to = addDays(today, 13);

  const [skills, units] = await Promise.all([db.skill.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }), scopeUnits(me)]);
  const centres = units.filter((u) => u.type === "CENTRE");
  const skill = skills.find((s) => s.id === sp.skill);
  const centre = centres.find((c) => c.id === sp.centre);
  const min = sp.level === "3" || sp.level === "4" ? Number(sp.level) : 0;

  const users = await db.user.findMany({
    where: {
      active: true,
      memberships: { some: {} },
      ...(centre ? { centreId: centre.id } : {}),
      ...(skill || min ? { skills: { some: { level: { gte: min }, ...(skill ? { skillId: skill.id } : {}) } } } : {}),
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      title: true,
      role: true,
      memberships: { select: { unit: { select: { name: true } } } },
      skills: { select: { skillId: true, level: true, skill: { select: { name: true } } }, orderBy: { level: "desc" } },
    },
  });
  const b = await buildLoad(users.map((u) => u.id), today, to);
  const byId = new Map(users.map((u) => [u.id, u]));

  const rows = personRows(users.map((u) => ({ id: u.id, name: u.name, title: u.title, role: u.role, share: 100, teams: [] })), b, today, to)
    .filter((r) => r.pct < ROOM_PCT && r.free > 0)
    .sort((a, z) => z.free - a.free)
    .map((r) => {
      const u = byId.get(r.id)!;
      const matching = u.skills.filter((s) => s.level >= min && (!skill || s.skillId === skill.id)).slice(0, 3);
      return { ...r, sub: [u.memberships.map((m) => m.unit.name).join(", "), matching.map((s) => `${s.skill.name} ${s.level}/5`).join(", ")].filter(Boolean).join(" · ") };
    });

  // A person's free hours count towards each skill they could be lent for: level 3 or above, the same bar as supply on the Skills page.
  const freeBy = new Map<string, number>();
  for (const r of rows) {
    for (const s of byId.get(r.id)!.skills) if (s.level >= Math.max(3, min)) freeBy.set(s.skill.name, (freeBy.get(s.skill.name) ?? 0) + r.free);
  }
  const top = [...freeBy].sort((a, z) => z[1] - a[1]).slice(0, 3);

  return (
    <>
      <TitleBlock
        title="Bench"
        sub={`People with less than ${ROOM_PCT}% of their time committed · ${fmtRange(today, to)}`}
        stats={[
          { label: "People with room", value: rows.length },
          { label: "Free hours", value: `${fmtHours(Math.round(rows.reduce((s, r) => s + r.free, 0)))}h`, hint: "Capacity not yet committed over the next two weeks, added up across the people listed" },
          ...top.map(([name, hours]) => ({ label: `Free in ${name}`, value: `${fmtHours(Math.round(hours))}h`, hint: "Free hours of the people listed who hold this skill at level 3 or above" })),
        ]}
      />

      <Panel title="Who has room" aside={<span className="max-md:hidden"><LoadLegend /></span>}>
        <div className="no-print flex flex-wrap items-end gap-3 border-b border-rule-strong px-3.5 py-2.5">
          <ParamSelect name="skill" label="Skill" value={skill?.id ?? ""} options={[{ value: "", label: "Any skill" }, ...skills.map((s) => ({ value: s.id, label: s.name }))]} />
          <ParamSelect name="centre" label="Centre" value={centre?.id ?? ""} options={[{ value: "", label: "Any centre" }, ...centres.map((c) => ({ value: c.id, label: c.name }))]} />
          <ParamSelect name="level" label="Minimum level" value={min ? String(min) : ""} options={[{ value: "", label: "Any level" }, { value: "3", label: "3 or above" }, { value: "4", label: "4 or above" }]} />
        </div>
        {rows.length === 0 ? (
          <div className="p-3.5">
            <Empty title="Nobody matches these filters" action={<Link href="/planner/bench" className="btn">Clear filters</Link>}>
              People appear here when less than {ROOM_PCT}% of their next two weeks is committed and they have hours free. Widen the skill, centre or level filter.
            </Empty>
          </div>
        ) : (
          <LoadTable rows={rows} days={b.days} today={today} overPct={b.rules.overloadPct} />
        )}
      </Panel>
    </>
  );
}
