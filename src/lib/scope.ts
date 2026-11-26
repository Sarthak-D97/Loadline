/** Who may see and change what. Every page and every action goes through these. */
import type { Prisma } from "@prisma/client";
import type { Me } from "./auth";
import { db } from "./db";

const NONE = { id: "__none__" };

/** Units inside the viewer's scope. */
export function unitScope(me: Me): Prisma.OrgUnitWhereInput {
  if (me.wide) return {};
  return me.heads.length ? { OR: me.heads.map((h) => ({ path: { startsWith: h.path } })) } : NONE;
}

/** People the viewer may see: themselves, direct reports, and anyone in a unit they head. */
export function userScope(me: Me): Prisma.UserWhereInput {
  if (me.wide) return {};
  return { OR: [{ id: me.id }, { managerId: me.id }, { memberships: { some: { unit: unitScope(me) } } }] };
}

/** Tasks the viewer may see. */
export function taskScope(me: Me): Prisma.TaskWhereInput {
  if (me.wide) return {};
  return { OR: [{ assigneeId: me.id }, { creatorId: me.id }, { unit: unitScope(me) }] };
}

/** Projects that touch the viewer's scope: owned by a unit they run, by a unit above it, or carrying their own tasks. */
export function projectScope(me: Me): Prisma.ProjectWhereInput {
  if (me.wide) return {};
  const lineage = [...new Set(me.heads.flatMap((h) => h.path.split("/").filter(Boolean)))];
  return { OR: [{ unit: unitScope(me) }, { unitId: { in: lineage } }, { tasks: { some: { assigneeId: me.id } } }] };
}

export const scopeUnits = (me: Me) =>
  db.orgUnit.findMany({
    where: unitScope(me),
    orderBy: { path: "asc" },
    select: { id: true, name: true, code: true, type: true, path: true, parentId: true, headId: true },
  });
export type ScopeUnit = Awaited<ReturnType<typeof scopeUnits>>[number];

/** The unit a team-level page should show: the one asked for if it is in scope, else the viewer's own. */
export async function resolveUnit(me: Me, wanted?: string): Promise<{ unit: ScopeUnit; units: ScopeUnit[] } | null> {
  const units = await scopeUnits(me);
  if (!units.length) return null;
  const unit =
    units.find((u) => u.id === wanted) ??
    (me.wide ? units.find((u) => u.type === "ORG") : units.find((u) => me.heads.some((h) => h.id === u.id))) ??
    units[0];
  return { unit, units };
}

export interface Member {
  id: string;
  name: string;
  title: string;
  role: string;
  /** Share of this person's capacity that belongs to the unit (summed over its sub-units). */
  share: number;
  teams: string[];
}

/** Everyone in a unit and the units beneath it. */
export async function unitMembers(unitPath: string): Promise<Member[]> {
  const rows = await db.membership.findMany({
    where: { unit: { path: { startsWith: unitPath } }, user: { active: true } },
    select: { share: true, unit: { select: { name: true } }, user: { select: { id: true, name: true, title: true, role: true } } },
    orderBy: { user: { name: "asc" } },
  });
  const map = new Map<string, Member>();
  for (const r of rows) {
    const m = map.get(r.user.id) ?? map.set(r.user.id, { ...r.user, share: 0, teams: [] }).get(r.user.id)!;
    m.share = Math.min(100, m.share + r.share);
    m.teams.push(r.unit.name);
  }
  return [...map.values()];
}

export async function canSeeUser(me: Me, userId: string): Promise<boolean> {
  if (me.wide || userId === me.id) return true;
  return (await db.user.count({ where: { id: userId, ...userScope(me) } })) > 0;
}

/** May the viewer create, assign or change work in this unit? Leadership is read-only. */
export async function canManageUnit(me: Me, unitId: string): Promise<boolean> {
  if (!me.canManage) return false;
  if (me.role === "ADMIN" || me.role === "PLANNER") return true;
  return (await db.orgUnit.count({ where: { id: unitId, ...unitScope(me) } })) > 0;
}

/** May the viewer approve this person's leave and timesheets? Their manager, or an admin. */
export async function canApproveFor(me: Me, userId: string): Promise<boolean> {
  if (userId === me.id) return false;
  if (me.role === "ADMIN") return true;
  return (await db.user.count({ where: { id: userId, managerId: me.id } })) > 0;
}
