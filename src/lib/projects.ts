/** Project health: rolled up from its tasks. */
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { diffDays, toDay, today as getToday, type Day } from "./dates";
import { listTasks, type TaskRow } from "./views";

export type Health = "AT_RISK" | "WATCH" | "ON_TRACK" | "DONE";
export const HEALTH_LABEL: Record<Health, string> = { AT_RISK: "At risk", WATCH: "Some risk", ON_TRACK: "On track", DONE: "Done" };
export const HEALTH_TAG: Record<Health, string> = { AT_RISK: "tag tag-over", WATCH: "tag tag-ink", ON_TRACK: "tag", DONE: "tag tag-solid" };

export interface ProjectView {
  id: string;
  code: string;
  name: string;
  status: string;
  unit: string;
  owner: { id: string; name: string } | null;
  due: Day | null;
  open: number;
  done: number;
  risky: number;
  unowned: number;
  logged: number;
  estimate: number;
  health: Health;
  why: string;
  tasks: TaskRow[];
}

export async function projectViews(where: Prisma.ProjectWhereInput): Promise<ProjectView[]> {
  const today = getToday();
  const projects = await db.project.findMany({
    where,
    orderBy: { dueDate: "asc" },
    select: { id: true, code: true, name: true, status: true, dueDate: true, unit: { select: { name: true } }, owner: { select: { id: true, name: true } } },
  });
  if (!projects.length) return [];
  const ids = projects.map((p) => p.id);
  const [openTasks, doneCounts, doneHours] = await Promise.all([
    listTasks({ projectId: { in: ids }, status: { in: ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED"] } }, { take: 2000 }),
    db.task.groupBy({ by: ["projectId"], where: { projectId: { in: ids }, status: "DONE" }, _count: true, _sum: { estimateHours: true } }),
    db.timeEntry.groupBy({ by: ["taskId"], where: { task: { projectId: { in: ids }, status: "DONE" } }, _sum: { hours: true } }),
  ]);
  const doneTaskProject = new Map(
    (await db.task.findMany({ where: { id: { in: doneHours.map((d) => d.taskId).filter((x): x is string => !!x) } }, select: { id: true, projectId: true } })).map((t) => [t.id, t.projectId]),
  );
  const loggedDone = new Map<string, number>();
  for (const d of doneHours) {
    const pid = d.taskId ? doneTaskProject.get(d.taskId) : null;
    if (pid) loggedDone.set(pid, (loggedDone.get(pid) ?? 0) + (d._sum.hours ?? 0));
  }

  return projects.map((p) => {
    const tasks = openTasks.filter((t) => t.project?.id === p.id);
    const dc = doneCounts.find((d) => d.projectId === p.id);
    const done = dc?._count ?? 0;
    const risky = tasks.filter((t) => t.risk.risk === "OVERDUE" || t.risk.risk === "AT_RISK").length;
    const unowned = tasks.filter((t) => !t.assignee).length;
    const due = p.dueDate ? toDay(p.dueDate) : null;
    const left = tasks.reduce((s, t) => s + t.remaining, 0);
    const daysLeft = due ? diffDays(today, due) : null;
    let health: Health = "ON_TRACK";
    let why = "Open work fits in its owners' capacity before each due date.";
    if (p.status === "DONE" || (tasks.length === 0 && done > 0)) {
      health = "DONE";
      why = "Every task is finished.";
    } else if (daysLeft !== null && daysLeft < 0) {
      health = "AT_RISK";
      why = `The project date passed ${-daysLeft} day${daysLeft === -1 ? "" : "s"} ago with ${tasks.length} task${tasks.length === 1 ? "" : "s"} open.`;
    } else if (tasks.length >= 4 && risky / tasks.length >= 0.25) {
      health = "AT_RISK";
      why = `${risky} of ${tasks.length} open tasks are overdue or will not fit before their due date.`;
    } else if (risky > 0 || unowned > 0) {
      health = "WATCH";
      why = [risky ? `${risky} task${risky === 1 ? " is" : "s are"} overdue or at risk` : "", unowned ? `${unowned} ${unowned === 1 ? "has" : "have"} no owner` : ""].filter(Boolean).join(" and ") + ".";
    }
    return {
      id: p.id, code: p.code, name: p.name, status: p.status, unit: p.unit.name, owner: p.owner, due,
      open: tasks.length, done, risky, unowned,
      logged: tasks.reduce((s, t) => s + t.logged, 0) + (loggedDone.get(p.id) ?? 0),
      estimate: tasks.reduce((s, t) => s + t.estimate, 0) + (dc?._sum.estimateHours ?? 0),
      health, why: left > 0 && health === "ON_TRACK" ? `${why} ${Math.round(left)}h of effort is left.` : why,
      tasks,
    };
  });
}
