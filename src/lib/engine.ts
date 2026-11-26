/**
 * The capacity engine. Pure functions over plain data: no database, no clock.
 * The rules are written out in docs/SPEC.md section 6.
 */
import { addDays, diffDays, eachDay, weekdayIdx, type Day } from "./dates";

export interface LeaveSpan {
  start: Day;
  end: Day;
  halfDay: boolean;
}

export interface Person {
  id: string;
  /** Hours per weekday, Monday first. */
  workHours: number[];
  centreId: string | null;
  /** Approved leave only. */
  leaves: LeaveSpan[];
}

export interface Holidays {
  /** Holidays that apply to every centre. */
  all: Set<Day>;
  byCentre: Map<string, Set<Day>>;
}

export interface WorkItem {
  id: string;
  assigneeId: string | null;
  status: string;
  priority: string;
  /** Estimated hours. */
  estimate: number;
  /** Hours already logged against it. */
  logged: number;
  start: Day | null;
  due: Day | null;
  skillIds: string[];
  unitId: string;
}

export interface DayLoad {
  day: Day;
  capacity: number;
  planned: number;
  logged: number;
  /** What counts against the line: logged for past days, planned (plus anything logged today) from today. */
  load: number;
  leave: "full" | "half" | null;
  holiday: boolean;
}

export const CLOSED = new Set(["DONE", "CANCELLED"]);
/** Working days a task without a due date is spread across. */
export const DEFAULT_WINDOW = 5;

export const parseWorkHours = (s: string): number[] => {
  const h = s.split(",").map((x) => Number(x) || 0);
  while (h.length < 7) h.push(0);
  return h.slice(0, 7);
};

export function isHoliday(p: Person, day: Day, hol: Holidays): boolean {
  return hol.all.has(day) || (!!p.centreId && !!hol.byCentre.get(p.centreId)?.has(day));
}

export function leaveOn(p: Person, day: Day): "full" | "half" | null {
  for (const l of p.leaves) if (day >= l.start && day <= l.end) return l.halfDay ? "half" : "full";
  return null;
}

/** A person's load line for one day. */
export function capacityOn(p: Person, day: Day, hol: Holidays): number {
  const base = p.workHours[weekdayIdx(day)] ?? 0;
  if (base === 0 || isHoliday(p, day, hol)) return 0;
  const leave = leaveOn(p, day);
  return leave === "full" ? 0 : leave === "half" ? base / 2 : base;
}

export const remaining = (t: WorkItem): number => Math.max(0, t.estimate - t.logged);

/** The next `n` days from `from` (inclusive) on which the person has any capacity. */
function workingDays(p: Person, from: Day, n: number, hol: Holidays): Day[] {
  const out: Day[] = [];
  for (let d = from, guard = 0; out.length < n && guard < 120; d = addDays(d, 1), guard++) {
    if (capacityOn(p, d, hol) > 0) out.push(d);
  }
  return out;
}

/** The days a task occupies for its assignee, from today on. */
export function taskWindow(t: Pick<WorkItem, "start" | "due">, p: Person, hol: Holidays, today: Day): Day[] {
  const from = t.start && t.start > today ? t.start : today;
  if (!t.due) return workingDays(p, from, DEFAULT_WINDOW, hol);
  const days = eachDay(from, t.due).filter((d) => capacityOn(p, d, hol) > 0);
  if (days.length) return days;
  // No working day inside its own dates (leave, holidays): it falls on the last working day before it is due.
  const before = eachDay(today, t.due).filter((d) => capacityOn(p, d, hol) > 0);
  // Overdue, or nothing left before the due date: it all lands on the next working day.
  return before.length ? [before[before.length - 1]] : workingDays(p, today, 1, hol);
}

/** Spread a task's remaining effort over its window, in proportion to each day's capacity. */
export function spread(t: WorkItem, p: Person, hol: Holidays, today: Day): Map<Day, number> {
  const out = new Map<Day, number>();
  const left = remaining(t);
  if (left <= 0 || CLOSED.has(t.status)) return out;
  const days = taskWindow(t, p, hol, today);
  const total = days.reduce((s, d) => s + capacityOn(p, d, hol), 0);
  for (const d of days) out.set(d, total > 0 ? (left * capacityOn(p, d, hol)) / total : left / days.length);
  return out;
}

/** One person's load, day by day. `loggedByDay` is everything they logged, task or not. */
export function personLoad(
  p: Person,
  tasks: WorkItem[],
  loggedByDay: Map<Day, number>,
  days: Day[],
  hol: Holidays,
  today: Day,
): DayLoad[] {
  const planned = new Map<Day, number>();
  for (const t of tasks) {
    for (const [d, h] of spread(t, p, hol, today)) planned.set(d, (planned.get(d) ?? 0) + h);
  }
  return days.map((day) => {
    const logged = loggedByDay.get(day) ?? 0;
    const plan = day >= today ? (planned.get(day) ?? 0) : 0;
    return {
      day,
      capacity: capacityOn(p, day, hol),
      planned: plan,
      logged,
      load: day < today ? logged : plan + (day === today ? logged : 0),
      leave: leaveOn(p, day),
      holiday: isHoliday(p, day, hol),
    };
  });
}

export interface Totals {
  capacity: number;
  load: number;
  /** load / capacity as a percentage; 0 when there is no capacity and no load. */
  pct: number;
  free: number;
  over: number;
}

export function totals(days: Pick<DayLoad, "capacity" | "load">[]): Totals {
  let capacity = 0;
  let load = 0;
  let free = 0;
  let over = 0;
  for (const d of days) {
    capacity += d.capacity;
    load += d.load;
    free += Math.max(0, d.capacity - d.load);
    over += Math.max(0, d.load - d.capacity);
  }
  const pct = capacity > 0 ? Math.round((load / capacity) * 100) : load > 0 ? 999 : 0;
  return { capacity, load, pct, free, over };
}

export const inWindow = (days: DayLoad[], from: Day, to: Day) => days.filter((d) => d.day >= from && d.day <= to);

/* ---------------------------------- risk ---------------------------------- */

export type Risk = "OVERDUE" | "AT_RISK" | "WATCH" | "OK";
export interface RiskResult {
  risk: Risk;
  reason: string;
}

const h1 = (n: number) => (Math.round(n * 10) / 10).toString();

/**
 * Will this task finish by its due date? Earliest-due-first: everything the assignee owes on or
 * before this task's due date has to fit in their capacity between today and that date.
 * Capacity is worked out from the person directly, so it holds however far away the due date is.
 * @param person the assignee (undefined when the task has no owner)
 * @param siblings every open task of the assignee, this one included
 */
export function taskRisk(t: WorkItem, person: Person | undefined, siblings: WorkItem[], hol: Holidays, today: Day): RiskResult {
  if (CLOSED.has(t.status)) return { risk: "OK", reason: "" };
  if (t.due && t.due < today) {
    const n = diffDays(t.due, today);
    return { risk: "OVERDUE", reason: `Due ${n} day${n === 1 ? "" : "s"} ago` };
  }
  if (!t.due) return { risk: "OK", reason: "" };
  const daysLeft = diffDays(today, t.due);
  const inDays = daysLeft === 0 ? "today" : `in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;

  if (!t.assigneeId || !person) {
    return daysLeft <= 3 ? { risk: "AT_RISK", reason: `No owner and due ${inDays}` } : { risk: "OK", reason: "" };
  }

  let cap = 0;
  let leaveDays = 0;
  for (const d of eachDay(today, t.due)) {
    cap += capacityOn(person, d, hol);
    if (leaveOn(person, d) === "full" && (person.workHours[weekdayIdx(d)] ?? 0) > 0 && !isHoliday(person, d, hol)) leaveDays++;
  }
  const left = remaining(t);
  const leaveNote = leaveDays > 0 ? `, with ${leaveDays} day${leaveDays === 1 ? "" : "s"} of leave` : "";

  if (left > cap + 0.01) {
    return { risk: "AT_RISK", reason: `Needs ${h1(left)}h but only ${h1(cap)}h of capacity is left before it is due${leaveNote}` };
  }
  if (t.status === "BLOCKED" && daysLeft <= 5) return { risk: "AT_RISK", reason: `Blocked and due ${inDays}` };

  const owed = siblings.reduce((s, x) => s + (!CLOSED.has(x.status) && x.due && x.due <= t.due! ? remaining(x) : 0), 0);
  if (owed > cap + 0.01) {
    return { risk: "AT_RISK", reason: `${h1(owed)}h is due by then against ${h1(cap)}h of capacity${leaveNote}` };
  }
  if (cap > 0 && owed >= cap * 0.9) return { risk: "WATCH", reason: `${h1(owed)}h is due by then against ${h1(cap)}h of capacity` };
  return { risk: "OK", reason: "" };
}

/* ----------------------------- recommendation ----------------------------- */

export interface Candidate {
  person: Person;
  /** Load from today across the planning horizon. */
  loads: DayLoad[];
  /** skillId -> level 1..5 */
  skills: Map<string, number>;
  /** Share of completed tasks finished on time, 0..1; null with no history. */
  onTimeRate: number | null;
}

export interface Recommendation {
  personId: string;
  score: number;
  parts: { capacity: number; skill: number; track: number; fairness: number };
  /** Free hours inside the task's window before this task is added. */
  free: number;
  /** Hours of this task that would sit above the line. */
  overBy: number;
  /** Utilization across the window before and after taking the task. */
  pctBefore: number;
  pctAfter: number;
  leaveDays: number;
  /** The days the task would occupy and the hours it adds to each: the live preview. */
  added: Map<Day, number>;
  reasons: string[];
}

export const WEIGHTS = { capacity: 45, skill: 35, track: 10, fairness: 10 } as const;

export function recommend(
  task: Pick<WorkItem, "estimate" | "start" | "due" | "skillIds">,
  candidates: Candidate[],
  hol: Holidays,
  today: Day,
  skillNames: Map<string, string> = new Map(),
): Recommendation[] {
  const horizon = (c: Candidate) => totals(c.loads.slice(0, 14)).pct;
  const avg = candidates.length ? candidates.reduce((s, c) => s + horizon(c), 0) / candidates.length : 0;

  return candidates
    .map((c) => {
      const days = taskWindow(task, c.person, hol, today);
      const byDay = new Map(c.loads.map((d) => [d.day, d]));
      const win = days.map((d) => byDay.get(d)).filter((d): d is DayLoad => !!d);
      const before = totals(win);
      const overBy = Math.max(0, task.estimate - before.free);
      const capacity = task.estimate > 0 ? Math.min(1, before.free / task.estimate) : before.free > 0 ? 1 : 0;

      const levels = task.skillIds.map((id) => c.skills.get(id) ?? 0);
      const skill = levels.length ? levels.reduce((s, l) => s + l / 5, 0) / levels.length : 1;
      const track = c.onTimeRate ?? 0.75;
      const fairness = Math.max(0, Math.min(1, 1 - horizon(c) / (2 * Math.max(avg, 1))));

      const capTotal = win.reduce((s, d) => s + d.capacity, 0);
      const added = new Map<Day, number>();
      for (const d of win) added.set(d.day, capTotal > 0 ? (task.estimate * d.capacity) / capTotal : 0);

      // Counted over the dates the task was asked for, not the days it gets pushed to.
      const first = task.start && task.start > today ? task.start : today;
      const last = task.due ?? days[days.length - 1] ?? today;
      const leaveDays = eachDay(first, last).filter((d) => leaveOn(c.person, d) !== null).length;

      const reasons: string[] = [];
      reasons.push(
        overBy > 0
          ? `${h1(before.free)}h free of the ${h1(task.estimate)}h needed, ${h1(overBy)}h would go over the line`
          : `${h1(before.free)}h free before it is due`,
      );
      if (task.skillIds.length) {
        reasons.push(
          task.skillIds
            .map((id) => `${skillNames.get(id) ?? "Skill"} ${c.skills.get(id) ?? 0}/5`)
            .join(", "),
        );
      }
      if (c.onTimeRate !== null) reasons.push(`${Math.round(c.onTimeRate * 100)}% delivered on time`);
      if (leaveDays > 0) reasons.push(`On leave ${leaveDays} day${leaveDays === 1 ? "" : "s"} in this window`);

      return {
        personId: c.person.id,
        score: Math.round(
          WEIGHTS.capacity * capacity + WEIGHTS.skill * skill + WEIGHTS.track * track + WEIGHTS.fairness * fairness,
        ),
        parts: { capacity, skill, track, fairness },
        free: before.free,
        overBy,
        pctBefore: before.pct,
        pctAfter: capTotal > 0 ? Math.round(((before.load + task.estimate) / capTotal) * 100) : 999,
        leaveDays,
        added,
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score || b.free - a.free);
}

/* -------------------------------- fairness -------------------------------- */

/** Gini coefficient: 0 is perfectly even, 1 is one person carrying everything. */
export function gini(values: number[]): number {
  const v = values.filter((x) => x >= 0).sort((a, b) => a - b);
  const n = v.length;
  const sum = v.reduce((s, x) => s + x, 0);
  if (n < 2 || sum === 0) return 0;
  let acc = 0;
  v.forEach((x, i) => (acc += (2 * (i + 1) - n - 1) * x));
  return acc / (n * sum);
}

/** 1.0 is perfectly even distribution. */
export const fairnessIndex = (utilizations: number[]): number => Math.round((1 - gini(utilizations)) * 100) / 100;

/* -------------------------------- rebalance ------------------------------- */

export interface Move {
  taskId: string;
  fromId: string;
  toId: string;
  hours: number;
  fromBefore: number;
  fromAfter: number;
  toBefore: number;
  toAfter: number;
  skillMatch: number;
}

const PRIORITY_RANK: Record<string, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, URGENT: 3 };

/**
 * Propose moves of not-yet-started work from people over the line to people with room and the skills.
 * Works on a copy: each accepted move changes the loads the next proposal sees.
 */
export function proposeRebalance(
  people: { person: Person; skills: Map<string, number>; logged: Map<Day, number> }[],
  tasks: WorkItem[],
  days: Day[],
  hol: Holidays,
  today: Day,
  overloadPct = 100,
  /** Nobody is filled beyond this by a move. */
  targetPct = 90,
  /** Which tasks may be moved at all (e.g. only those owned by the unit being rebalanced). */
  movableIf: (t: WorkItem) => boolean = () => true,
): Move[] {
  const mine = new Map<string, WorkItem[]>(people.map((p) => [p.person.id, []]));
  for (const t of tasks) if (t.assigneeId && mine.has(t.assigneeId)) mine.get(t.assigneeId)!.push(t);
  const pct = (id: string) => {
    const p = people.find((x) => x.person.id === id)!;
    return totals(personLoad(p.person, mine.get(id)!, p.logged, days, hol, today).filter((d) => d.day >= today)).pct;
  };

  const moves: Move[] = [];
  const over = people.filter((p) => pct(p.person.id) > overloadPct).sort((a, b) => pct(b.person.id) - pct(a.person.id));

  for (const src of over) {
    const movable = mine
      .get(src.person.id)!
      .filter((t) => (t.status === "TODO" || t.status === "BACKLOG") && remaining(t) > 0 && movableIf(t))
      .sort((a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1) || (b.due ?? "9").localeCompare(a.due ?? "9"));

    for (const t of movable) {
      const fromBefore = pct(src.person.id);
      if (fromBefore <= overloadPct) break;
      // A task that sits outside the window takes nothing off the line: leave it where it is.
      const kept = mine.get(src.person.id)!;
      mine.set(src.person.id, kept.filter((x) => x.id !== t.id));
      const relief = fromBefore - pct(src.person.id);
      mine.set(src.person.id, kept);
      if (relief < 1) continue;

      let best: { id: string; match: number; before: number; after: number } | null = null;
      for (const dst of people) {
        if (dst.person.id === src.person.id) continue;
        const levels = t.skillIds.map((s) => dst.skills.get(s) ?? 0);
        const match = levels.length ? levels.reduce((s, l) => s + l / 5, 0) / levels.length : 1;
        if (match < 0.5) continue;
        const before = pct(dst.person.id);
        mine.get(dst.person.id)!.push(t);
        const after = pct(dst.person.id);
        mine.get(dst.person.id)!.pop();
        if (after > targetPct) continue;
        if (!best || match > best.match || (match === best.match && after < best.after)) {
          best = { id: dst.person.id, match, before, after };
        }
      }
      if (!best) continue;

      mine.set(src.person.id, mine.get(src.person.id)!.filter((x) => x.id !== t.id));
      mine.get(best.id)!.push(t);
      moves.push({
        taskId: t.id,
        fromId: src.person.id,
        toId: best.id,
        hours: remaining(t),
        fromBefore,
        fromAfter: pct(src.person.id),
        toBefore: best.before,
        toAfter: best.after,
        skillMatch: best.match,
      });
    }
  }
  return moves;
}
