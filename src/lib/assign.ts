/** Smart assignment: who could take a piece of work, ranked and explained. */
import { db } from "./db";
import { addDays, fromDay, today as getToday, type Day } from "./dates";
import { recommend, type Recommendation } from "./engine";
import { buildLoad, onTimeRates } from "./load";
import { unitMembers, type Member } from "./scope";

interface UnitLike {
  id: string;
  path: string;
}

/** The department a unit sits in (or the unit itself when it is a department or higher). */
export async function departmentOf(unit: UnitLike): Promise<{ id: string; name: string; path: string }> {
  const ids = unit.path.split("/").filter(Boolean);
  const chain = await db.orgUnit.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, type: true, path: true } });
  const byDepth = chain.sort((a, b) => b.path.length - a.path.length);
  return byDepth.find((u) => u.type === "DEPARTMENT") ?? byDepth.find((u) => u.type === "CENTRE") ?? byDepth[0];
}

/** People who may be given work in a unit: its members, anyone lent to it, and optionally the whole department. */
export async function candidatePool(unit: UnitLike, wider: boolean): Promise<Member[]> {
  const base = await unitMembers(wider ? (await departmentOf(unit)).path : unit.path);
  const lent = await db.resourceRequest.findMany({
    where: { unitId: unit.id, status: "FULFILLED", proposedUserId: { not: null }, endDate: { gte: fromDay(getToday()) } },
    select: { proposedUser: { select: { id: true, name: true, title: true, role: true } } },
  });
  const seen = new Set(base.map((m) => m.id));
  for (const l of lent) {
    if (l.proposedUser && !seen.has(l.proposedUser.id)) base.push({ ...l.proposedUser, share: 0, teams: ["On loan"] });
  }
  return base;
}

export interface CandidateView {
  id: string;
  name: string;
  title: string;
  teams: string[];
  score: number;
  parts: Recommendation["parts"];
  free: number;
  overBy: number;
  pctBefore: number;
  pctAfter: number;
  leaveDays: number;
  reasons: string[];
  /** Two weeks of this person's load with the task's hours laid on top, for the live preview. */
  days: { day: Day; capacity: number; load: number; logged: number; added: number; leave: "full" | "half" | null; holiday: boolean }[];
}

export interface TaskShape {
  estimate: number;
  start: Day | null;
  due: Day | null;
  skillIds: string[];
}

export async function recommendFor(unit: UnitLike, task: TaskShape, wider: boolean): Promise<CandidateView[]> {
  const pool = await candidatePool(unit, wider);
  if (!pool.length) return [];
  const ids = pool.map((p) => p.id);
  const today = getToday();
  const [b, rates, skills, names] = await Promise.all([
    // Far enough to cover the task's own dates, however far out it is due.
    buildLoad(ids, today, task.due && task.due > addDays(today, 41) ? task.due : addDays(today, 41)),
    onTimeRates(ids),
    db.userSkill.findMany({ where: { userId: { in: ids } }, select: { userId: true, skillId: true, level: true } }),
    db.skill.findMany({ select: { id: true, name: true } }),
  ]);
  const skillsBy = new Map<string, Map<string, number>>(ids.map((id) => [id, new Map()]));
  for (const s of skills) skillsBy.get(s.userId)!.set(s.skillId, s.level);

  const recs = recommend(
    task,
    ids.map((id) => ({ person: b.people.get(id)!, loads: b.loads.get(id)!, skills: skillsBy.get(id)!, onTimeRate: rates.get(id) ?? null })),
    b.hol,
    today,
    new Map(names.map((s) => [s.id, s.name])),
  );
  const info = new Map(pool.map((p) => [p.id, p]));
  return recs.map((r) => {
    const m = info.get(r.personId)!;
    return {
      id: m.id,
      name: m.name,
      title: m.title,
      teams: m.teams,
      score: r.score,
      parts: r.parts,
      free: r.free,
      overBy: r.overBy,
      pctBefore: r.pctBefore,
      pctAfter: r.pctAfter,
      leaveDays: r.leaveDays,
      reasons: r.reasons,
      days: b.loads.get(m.id)!.slice(0, 14).map((d) => ({
        day: d.day,
        capacity: d.capacity,
        load: d.load,
        logged: d.logged,
        added: r.added.get(d.day) ?? 0,
        leave: d.leave,
        holiday: d.holiday,
      })),
    };
  });
}
