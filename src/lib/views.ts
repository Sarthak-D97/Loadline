/** Read models shared by several pages. */
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { addDays, toDay, today as getToday, type Day } from "./dates";
import { taskRisk, type Holidays, type RiskResult } from "./engine";
import { buildLoad, type LoadBundle } from "./load";
import { PRIORITY_RANK } from "./types";

export interface TaskRow {
  id: string;
  key: string;
  title: string;
  status: string;
  priority: string;
  estimate: number;
  logged: number;
  remaining: number;
  start: Day | null;
  due: Day | null;
  completed: Day | null;
  onTime: boolean | null;
  unit: { id: string; name: string };
  project: { id: string; name: string; code: string } | null;
  assignee: { id: string; name: string } | null;
  risk: RiskResult;
}

// Tasks outside the bundle have no owner being measured, so holidays do not enter into their risk.
const NO_HOLIDAYS: Holidays = { all: new Set(), byCentre: new Map() };
const RISK_RANK: Record<string, number> = { OVERDUE: 0, AT_RISK: 1, WATCH: 2, OK: 3 };

/** Tasks matching `where`, with logged hours and risk worked out. Sorted: most at risk, then soonest due. */
export async function listTasks(
  where: Prisma.TaskWhereInput,
  opts: { take?: number; bundle?: LoadBundle; sort?: "risk" | "due" | "recent" } = {},
): Promise<TaskRow[]> {
  const today = getToday();
  const rows = await db.task.findMany({
    where,
    take: opts.take ?? 300,
    orderBy: opts.sort === "recent" ? { updatedAt: "desc" } : [{ dueDate: "asc" }, { createdAt: "desc" }],
    select: {
      id: true, key: true, title: true, status: true, priority: true, estimateHours: true, startDate: true, dueDate: true, completedAt: true, onTime: true, assigneeId: true,
      unit: { select: { id: true, name: true } },
      project: { select: { id: true, name: true, code: true } },
      assignee: { select: { id: true, name: true } },
      skills: { select: { skillId: true } },
    },
  });
  const open = rows.filter((r) => r.status !== "DONE" && r.status !== "CANCELLED");
  const assignees = [...new Set(open.map((r) => r.assigneeId).filter((x): x is string => !!x))];
  const b = opts.bundle ?? (assignees.length ? await buildLoad(assignees, today, addDays(today, 41)) : null);
  const openById = new Map(b?.tasks.map((t) => [t.id, t]));

  // Logged hours for anything the bundle does not already carry (closed tasks, unassigned ones).
  const missing = rows.filter((r) => !openById.has(r.id)).map((r) => r.id);
  const sums = missing.length ? await db.timeEntry.groupBy({ by: ["taskId"], where: { taskId: { in: missing } }, _sum: { hours: true } }) : [];
  const loggedBy = new Map(sums.map((s) => [s.taskId, s._sum.hours ?? 0]));

  const out = rows.map((r): TaskRow => {
    const o = openById.get(r.id);
    const logged = o?.logged ?? loggedBy.get(r.id) ?? 0;
    const due = r.dueDate ? toDay(r.dueDate) : null;
    const start = r.startDate ? toDay(r.startDate) : null;
    const item = { id: r.id, assigneeId: r.assigneeId, status: r.status, priority: r.priority, estimate: r.estimateHours, logged, start, due, skillIds: r.skills.map((s) => s.skillId), unitId: r.unit.id };
    return {
      id: r.id, key: r.key, title: r.title, status: r.status, priority: r.priority, estimate: r.estimateHours, logged,
      remaining: Math.max(0, r.estimateHours - logged), start, due,
      completed: r.completedAt ? toDay(r.completedAt) : null, onTime: r.onTime,
      unit: r.unit, project: r.project, assignee: r.assignee,
      risk: o && b ? b.risk(o) : taskRisk(item, undefined, [], NO_HOLIDAYS, today),
    };
  });
  if (opts.sort === "recent" || opts.sort === "due") return out;
  return out.sort(
    (a, z) =>
      RISK_RANK[a.risk.risk] - RISK_RANK[z.risk.risk] ||
      (a.due ?? "9999").localeCompare(z.due ?? "9999") ||
      (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[z.priority] ?? 2),
  );
}

/** Counts the problem statement asks for: assigned, active, completed, overdue. */
export async function workCounts(where: Prisma.TaskWhereInput, since: Day) {
  const today = getToday();
  const [assigned, active, completed, overdue] = await Promise.all([
    db.task.count({ where: { AND: [where, { status: { in: ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED"] } }] } }),
    db.task.count({ where: { AND: [where, { status: { in: ["IN_PROGRESS", "IN_REVIEW", "BLOCKED"] } }] } }),
    db.task.count({ where: { AND: [where, { status: "DONE", completedAt: { gte: new Date(`${since}T00:00:00Z`) } }] } }),
    db.task.count({ where: { AND: [where, { status: { in: ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED"] }, dueDate: { lt: new Date(`${today}T00:00:00Z`) } }] } }),
  ]);
  return { assigned, active, completed, overdue };
}
