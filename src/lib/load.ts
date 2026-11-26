/** Loads what the capacity engine needs from the database and runs it. No Next.js imports: the seed uses this too. */
import { db } from "./db";
import { addDays, eachDay, toDay, today as getToday, fromDay, type Day } from "./dates";
import {
  CLOSED,
  parseWorkHours,
  personLoad,
  taskRisk,
  type DayLoad,
  type Holidays,
  type Person,
  type RiskResult,
  type WorkItem,
} from "./engine";
import { DEFAULT_RULES, OPEN_STATUSES, type Rules } from "./types";

export async function getHolidays(): Promise<Holidays> {
  const rows = await db.holiday.findMany({ select: { date: true, centreId: true } });
  const hol: Holidays = { all: new Set(), byCentre: new Map() };
  for (const r of rows) {
    const d = toDay(r.date);
    if (!r.centreId) hol.all.add(d);
    else (hol.byCentre.get(r.centreId) ?? hol.byCentre.set(r.centreId, new Set()).get(r.centreId)!).add(d);
  }
  return hol;
}

export async function getRules(): Promise<Rules> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: "rules." } } });
  const rules = { ...DEFAULT_RULES };
  for (const r of rows) {
    const k = r.key.slice(6) as keyof Rules;
    if (k in rules && Number.isFinite(Number(r.value))) rules[k] = Number(r.value);
  }
  return rules;
}

export interface OpenTask extends WorkItem {
  key: string;
  title: string;
  projectId: string | null;
}

export interface LoadBundle {
  today: Day;
  days: Day[];
  hol: Holidays;
  rules: Rules;
  people: Map<string, Person>;
  loads: Map<string, DayLoad[]>;
  /** Everything each person logged, by day, inside the range. */
  logged: Map<string, Map<Day, number>>;
  /** Open tasks assigned to these people, plus any extra unassigned ones asked for. */
  tasks: OpenTask[];
  tasksBy: Map<string, OpenTask[]>;
  risk: (t: OpenTask) => RiskResult;
}

const taskSelect = {
  id: true,
  key: true,
  title: true,
  assigneeId: true,
  status: true,
  priority: true,
  estimateHours: true,
  startDate: true,
  dueDate: true,
  unitId: true,
  projectId: true,
  skills: { select: { skillId: true } },
} as const;

/**
 * @param userIds people to compute; undefined means every active person
 * @param unassignedIn also return open unassigned tasks from these units (they carry no load)
 */
export async function buildLoad(
  userIds: string[] | undefined,
  from: Day,
  to: Day,
  opts: { unassignedIn?: string[] } = {},
): Promise<LoadBundle> {
  const today = getToday();
  const [hol, rules, users] = await Promise.all([
    getHolidays(),
    getRules(),
    db.user.findMany({
      where: userIds ? { id: { in: userIds } } : { active: true },
      select: {
        id: true,
        workHours: true,
        centreId: true,
        leaves: {
          where: { status: "APPROVED", endDate: { gte: fromDay(addDays(from, -1)) } },
          select: { startDate: true, endDate: true, halfDay: true },
        },
      },
    }),
  ]);
  const ids = users.map((u) => u.id);

  const [rows, entries] = await Promise.all([
    db.task.findMany({
      where: {
        status: { in: OPEN_STATUSES },
        OR: [
          { assigneeId: { in: ids } },
          ...(opts.unassignedIn?.length ? [{ assigneeId: null, unitId: { in: opts.unassignedIn } }] : []),
        ],
      },
      select: taskSelect,
    }),
    db.timeEntry.groupBy({
      by: ["userId", "date"],
      where: { userId: { in: ids }, date: { gte: fromDay(from), lte: fromDay(to) } },
      _sum: { hours: true },
    }),
  ]);
  const loggedOnTask = await db.timeEntry.groupBy({
    by: ["taskId"],
    where: { taskId: { in: rows.map((r) => r.id) } },
    _sum: { hours: true },
  });
  const loggedMap = new Map(loggedOnTask.map((r) => [r.taskId, r._sum.hours ?? 0]));

  const tasks: OpenTask[] = rows.map((r) => ({
    id: r.id,
    key: r.key,
    title: r.title,
    assigneeId: r.assigneeId,
    status: r.status,
    priority: r.priority,
    estimate: r.estimateHours,
    logged: loggedMap.get(r.id) ?? 0,
    start: r.startDate ? toDay(r.startDate) : null,
    due: r.dueDate ? toDay(r.dueDate) : null,
    skillIds: r.skills.map((s) => s.skillId),
    unitId: r.unitId,
    projectId: r.projectId,
  }));

  const people = new Map<string, Person>(
    users.map((u) => [
      u.id,
      {
        id: u.id,
        workHours: parseWorkHours(u.workHours),
        centreId: u.centreId,
        leaves: u.leaves.map((l) => ({ start: toDay(l.startDate), end: toDay(l.endDate), halfDay: l.halfDay })),
      },
    ]),
  );
  const logged = new Map<string, Map<Day, number>>(ids.map((id) => [id, new Map()]));
  for (const e of entries) logged.get(e.userId)?.set(toDay(e.date), e._sum.hours ?? 0);
  const tasksBy = new Map<string, OpenTask[]>(ids.map((id) => [id, []]));
  for (const t of tasks) if (t.assigneeId) tasksBy.get(t.assigneeId)?.push(t);

  const days = eachDay(from, to);
  const loads = new Map<string, DayLoad[]>();
  for (const [id, p] of people) loads.set(id, personLoad(p, tasksBy.get(id)!, logged.get(id)!, days, hol, today));

  return {
    today,
    days,
    hol,
    rules,
    people,
    loads,
    logged,
    tasks,
    tasksBy,
    risk: (t) => taskRisk(t, t.assigneeId ? people.get(t.assigneeId) : undefined, (t.assigneeId && tasksBy.get(t.assigneeId)) || [t], hol, today),
  };
}

/** Share of a person's completed tasks that were finished on time; absent with no history. */
export async function onTimeRates(userIds: string[]): Promise<Map<string, number>> {
  const rows = await db.task.groupBy({
    by: ["assigneeId", "onTime"],
    where: { assigneeId: { in: userIds }, status: "DONE", onTime: { not: null } },
    _count: true,
  });
  const agg = new Map<string, { on: number; all: number }>();
  for (const r of rows) {
    if (!r.assigneeId) continue;
    const a = agg.get(r.assigneeId) ?? agg.set(r.assigneeId, { on: 0, all: 0 }).get(r.assigneeId)!;
    a.all += r._count;
    if (r.onTime) a.on += r._count;
  }
  return new Map([...agg].map(([id, a]) => [id, a.on / a.all]));
}

export const isOpen = (status: string) => !CLOSED.has(status);
