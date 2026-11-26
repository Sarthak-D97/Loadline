"use server";

import { requireMe } from "../auth";
import { db } from "../db";
import { projectScope, taskScope, userScope } from "../scope";
import { STATUS_LABEL } from "../types";

export interface Hit {
  type: "Person" | "Task" | "Project";
  label: string;
  sub: string;
  href: string;
}

/** Search across what the viewer is allowed to see. */
export async function searchAll(query: string): Promise<Hit[]> {
  const me = await requireMe();
  const q = query.trim().slice(0, 60);
  if (q.length < 2) return [];
  const [people, tasks, projects] = await Promise.all([
    db.user.findMany({ where: { AND: [userScope(me), { active: true, OR: [{ name: { contains: q } }, { email: { contains: q } }] }] }, take: 5, select: { id: true, name: true, title: true } }),
    db.task.findMany({ where: { AND: [taskScope(me), { OR: [{ title: { contains: q } }, { key: { contains: q.toUpperCase() } }] }] }, take: 6, orderBy: { updatedAt: "desc" }, select: { key: true, title: true, status: true } }),
    db.project.findMany({ where: { AND: [projectScope(me), { OR: [{ name: { contains: q } }, { code: { contains: q.toUpperCase() } }] }] }, take: 4, select: { id: true, name: true, code: true } }),
  ]);
  return [
    ...people.map((p): Hit => ({ type: "Person", label: p.name, sub: p.title, href: `/people/${p.id}` })),
    ...tasks.map((t): Hit => ({ type: "Task", label: t.title, sub: `${t.key} · ${STATUS_LABEL[t.status] ?? t.status}`, href: `/tasks/${t.key}` })),
    ...projects.map((p): Hit => ({ type: "Project", label: p.name, sub: p.code, href: `/projects/${p.id}` })),
  ];
}
