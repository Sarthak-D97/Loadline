/**
 * Reports: one function per report, shared by the Reports page, the staffing page and the CSV export.
 * No Next.js imports, so the numbers can be checked from a script.
 */
import type { LoadRow } from "@/components/load-table";
import { db } from "./db";
import { addDays, diffDays, eachDay, fmtHours, fromDay, mondayOf, toDay, today as getToday, weekdayIdx, type Day } from "./dates";
import { inWindow, totals } from "./engine";
import { buildLoad } from "./load";
import { unitMembers } from "./scope";
import { mondaysFrom, unitWeekRow } from "./teamview";
import { ACTIVE_STATUSES, OPEN_STATUSES, RISK_LABEL, SHEET_LABEL, STATUS_LABEL } from "./types";
import { listTasks } from "./views";

export interface Report {
  title: string;
  columns: string[];
  /** Days are 'YYYY-MM-DD' and moments 'YYYY-MM-DD HH:MM', so a spreadsheet sorts them. */
  rows: (string | number)[][];
  /** One headline number for the page's title block. */
  stat?: { label: string; value: string | number; over?: boolean };
}

export interface ReportInput {
  unitPath: string;
  from: Day;
  to: Day;
  personId?: string;
}

export const REPORTS: { id: string; label: string }[] = [
  { id: "workload", label: "Workload" },
  { id: "utilization", label: "Utilization" },
  { id: "history", label: "Task history" },
  { id: "timesheets", label: "Timesheets" },
  { id: "risk", label: "At-risk work" },
];

const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && toDay(fromDay(d)) === d;

/** A usable reporting period: two real days, in order, at most 366 days apart. Null otherwise. */
export const period = (from?: string | null, to?: string | null): { from: Day; to: Day } | null =>
  from && to && isDay(from) && isDay(to) && from <= to && diffDays(from, to) <= 366 ? { from, to } : null;

const r1 = (n: number) => Math.round(n * 10) / 10;
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const inUnit = (i: ReportInput) => ({ unit: { path: { startsWith: i.unitPath } } });
/** The period as stored timestamps: from midnight on the first day to midnight after the last. */
const between = (i: ReportInput) => ({ gte: fromDay(i.from), lt: fromDay(addDays(i.to, 1)) });

/** The unit's people, or the one person asked for. Someone outside the unit gives nobody. */
async function people(i: ReportInput) {
  const members = await unitMembers(i.unitPath);
  return i.personId ? members.filter((m) => m.id === i.personId) : members;
}

/** Who holds how much of the unit's work. Open counts are as of today; completed is within the period. */
export async function workload(i: ReportInput): Promise<Report> {
  const today = getToday();
  const members = await people(i);
  const mine = { assigneeId: { in: members.map((m) => m.id) }, ...inUnit(i) };
  const [open, done] = await Promise.all([
    db.task.findMany({ where: { ...mine, status: { in: OPEN_STATUSES } }, select: { id: true, assigneeId: true, status: true, estimateHours: true, dueDate: true } }),
    db.task.groupBy({ by: ["assigneeId"], where: { ...mine, status: "DONE", completedAt: between(i) }, _count: true }),
  ]);
  const logged = await db.timeEntry.groupBy({ by: ["taskId"], where: { taskId: { in: open.map((t) => t.id) } }, _sum: { hours: true } });
  const loggedBy = new Map(logged.map((l) => [l.taskId, l._sum.hours ?? 0]));
  const doneBy = new Map(done.map((d) => [d.assigneeId, d._count]));

  const rows = members.map((m) => {
    const tasks = open.filter((t) => t.assigneeId === m.id);
    return [
      m.name,
      m.teams.join(", "),
      tasks.length,
      tasks.filter((t) => ACTIVE_STATUSES.includes(t.status)).length,
      doneBy.get(m.id) ?? 0,
      tasks.filter((t) => t.dueDate && toDay(t.dueDate) < today).length,
      r1(sum(tasks.map((t) => Math.max(0, t.estimateHours - (loggedBy.get(t.id) ?? 0))))),
    ];
  });
  return {
    title: "Workload by person",
    columns: ["Person", "Team", "Assigned (open)", "Active", "Completed in period", "Overdue", "Effort left (h)"],
    rows,
    stat: { label: "Effort left", value: `${fmtHours(sum(rows.map((r) => r[6] as number)))}h` },
  };
}

export async function utilization(i: ReportInput): Promise<Report> {
  const members = await people(i);
  const b = await buildLoad(members.map((m) => m.id), i.from, i.to);
  let capacity = 0;
  let load = 0;
  const rows = members.flatMap((m): (string | number)[][] => {
    const days = b.loads.get(m.id);
    if (!days) return [];
    const t = totals(days);
    const hours = b.people.get(m.id)!.workHours;
    capacity += t.capacity;
    load += t.load;
    // Leave counts only on days the person would otherwise have worked.
    const leave = sum(days.map((d) => (hours[weekdayIdx(d.day)] > 0 && !d.holiday ? (d.leave === "full" ? 1 : d.leave === "half" ? 0.5 : 0) : 0)));
    return [[m.name, m.teams.join(", "), r1(t.capacity), r1(t.load), t.pct, leave]];
  });
  const pct = totals([{ capacity, load }]).pct;
  if (rows.length > 1) rows.push(["Total", "", r1(capacity), r1(load), pct, sum(rows.map((r) => r[5] as number))]);
  return {
    title: "Utilization by person",
    // Past days count logged hours; from today onward the engine counts planned hours.
    columns: ["Person", "Team", "Capacity (h)", "Logged or planned (h)", "Utilization (%)", "Days on leave"],
    rows,
    stat: { label: "Utilization", value: `${pct}%`, over: pct > b.rules.overloadPct },
  };
}

const VERB: Record<string, string> = { STATUS: "Moved it", ESTIMATE: "Changed the estimate", DUE: "Moved the due date", PRIORITY: "Changed the priority" };
const named = (v: string | null) => (v ? (STATUS_LABEL[v] ?? v) : "none");

function happened(e: { type: string; fromValue: string | null; toValue: string | null; note: string | null }): string {
  const note = e.note ? `: ${e.note}` : "";
  if (e.type === "CREATED") return "Created the task";
  if (e.type === "COMMENT") return `Commented${note}`;
  if (e.type === "ASSIGNED") return (e.toValue ? `Assigned it to ${e.toValue}${e.fromValue ? `, from ${e.fromValue}` : ""}` : "Removed the owner") + note;
  return `${VERB[e.type] ?? e.type} from ${named(e.fromValue)} to ${named(e.toValue)}${note}`;
}

const HISTORY_MAX = 1000;

export async function history(i: ReportInput): Promise<Report> {
  const events = await db.taskEvent.findMany({
    where: {
      createdAt: between(i),
      task: inUnit(i),
      ...(i.personId ? { OR: [{ actorId: i.personId }, { task: { assigneeId: i.personId } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: HISTORY_MAX,
    select: { createdAt: true, type: true, fromValue: true, toValue: true, note: true, actor: { select: { name: true } }, task: { select: { key: true, title: true } } },
  });
  return {
    title: `Task history, newest first${events.length === HISTORY_MAX ? " (latest 1,000 events)" : ""}`,
    columns: ["When", "Task", "Title", "Who", "What happened"],
    // The Swedish locale prints 'YYYY-MM-DD HH:MM' in the server's own time zone.
    rows: events.map((e) => [e.createdAt.toLocaleString("sv-SE").slice(0, 16), e.task.key, e.task.title, e.actor?.name ?? "System", happened(e)]),
    stat: { label: "Tasks touched", value: new Set(events.map((e) => e.task.key)).size },
  };
}

export async function timesheets(i: ReportInput): Promise<Report> {
  const columns = ["Week of", "Person", "Status", "Logged (h)", "Capacity (h)", "Approver"];
  const title = "Timesheets by week";
  const mondays = eachDay(i.from, i.to).filter((d) => weekdayIdx(d) === 0);
  if (!mondays.length) return { title, columns, rows: [] };
  const last = mondays[mondays.length - 1];
  const today = getToday();
  const members = await people(i);
  const ids = members.map((m) => m.id);
  const [b, sheets] = await Promise.all([
    buildLoad(ids, mondays[0], addDays(last, 6)),
    db.timesheet.findMany({
      where: { userId: { in: ids }, weekStart: { gte: fromDay(mondays[0]), lte: fromDay(last) } },
      select: { userId: true, weekStart: true, status: true, approver: { select: { name: true } } },
    }),
  ]);
  const sheetOf = new Map(sheets.map((s) => [`${s.userId}|${toDay(s.weekStart)}`, s]));
  const rows = mondays.flatMap((mon) =>
    members.map((m) => {
      const week = inWindow(b.loads.get(m.id) ?? [], mon, addDays(mon, 6));
      const s = sheetOf.get(`${m.id}|${mon}`);
      const status = s ? (SHEET_LABEL[s.status] ?? s.status) : addDays(mon, 6) < today ? "Not submitted" : "Not due yet";
      return [mon, m.name, status, r1(sum(week.map((d) => d.logged))), r1(sum(week.map((d) => d.capacity))), s?.approver?.name ?? ""];
    }),
  );
  return { title, columns, rows, stat: { label: "Not submitted", value: rows.filter((r) => r[2] === "Not submitted").length } };
}

/** Open work that is overdue or will not fit before it is due, as of today. The period does not apply. */
export async function risk(i: ReportInput): Promise<Report> {
  // shortcut: ranks up to 5,000 open tasks in memory; page the query if a unit ever carries more.
  const tasks = (await listTasks({ ...inUnit(i), status: { in: OPEN_STATUSES }, ...(i.personId ? { assigneeId: i.personId } : {}) }, { take: 5000 })).filter(
    (t) => t.risk.risk === "OVERDUE" || t.risk.risk === "AT_RISK",
  );
  const overdue = tasks.filter((t) => t.risk.risk === "OVERDUE").length;
  return {
    title: "Overdue and at-risk work, as of today",
    columns: ["Task", "Title", "Owner", "Team", "Due", "Effort left (h)", "Risk", "Reason"],
    rows: tasks.map((t) => [t.key, t.title, t.assignee?.name ?? "No owner", t.unit.name, t.due ?? "", r1(t.remaining), RISK_LABEL[t.risk.risk], t.risk.reason]),
    stat: { label: "Overdue", value: overdue, over: overdue > 0 },
  };
}

/* -------------------------------- staffing -------------------------------- */

const PAST_WEEKS = 6;
const NEXT_WEEKS = 4;

export interface StaffingCase {
  id: string;
  name: string;
  path: string;
  department: string;
  centre: string;
  people: number;
  /** Of the last six full weeks, how many were logged above capacity. */
  weeksOver: number;
  pastPct: number;
  /** Total hours above capacity in those weeks, and the average across the weeks that were over. */
  overTotal: number;
  overPerWeek: number;
  /** The current week and the three after it, as planned. */
  nextPct: number;
  nextFree: number;
  /** The shortfall as a share of one member's standard week. */
  gap: number;
  /** Open tasks in the team that are overdue or at risk. */
  risky: number;
  qualifies: boolean;
  summary: string;
  help: string;
  /** Six past weeks and four ahead, for the load chart. */
  row: LoadRow;
}

/** The Mondays a staffing case looks at: six full weeks back, this week, three ahead. */
export const staffingWeeks = (today: Day = getToday()): Day[] => mondaysFrom(addDays(mondayOf(today), -7 * PAST_WEEKS), PAST_WEEKS + NEXT_WEEKS);

/**
 * Every team with the numbers behind its staffing case, cases first and most severe first.
 * A team has a case when it was over capacity in at least half of the last six weeks,
 * or its next four weeks are planned above 100%.
 */
export async function staffingCases(): Promise<{ today: Day; mondays: Day[]; overPct: number; teams: StaffingCase[] }> {
  const mondays = staffingWeeks();
  const units = await db.orgUnit.findMany({ orderBy: { path: "asc" }, select: { id: true, name: true, type: true, path: true } });
  const teams = units.filter((u) => u.type === "TEAM");
  const [b, members] = await Promise.all([
    buildLoad(undefined, mondays[0], addDays(mondays[mondays.length - 1], 6), { unassignedIn: units.map((u) => u.id) }),
    Promise.all(teams.map((t) => unitMembers(t.path))),
  ]);
  const above = (path: string, type: string) => units.find((u) => u.type === type && path.startsWith(u.path));
  const pathOf = new Map(units.map((u) => [u.id, u.path]));
  const riskyPaths = b.tasks.filter((t) => ["OVERDUE", "AT_RISK"].includes(b.risk(t).risk)).map((t) => pathOf.get(t.unitId) ?? "");

  const all = teams.map((t, k): StaffingCase & { dept?: string } => {
    const row = unitWeekRow(t, members[k], b, mondays, `/team?unit=${t.id}`);
    const past = totals(row.days.slice(0, PAST_WEEKS));
    const next = totals(row.days.slice(PAST_WEEKS));
    const weeksOver = row.days.slice(0, PAST_WEEKS).filter((w) => w.load > w.capacity + 0.05).length;
    const overPerWeek = weeksOver ? past.over / weeksOver : 0;
    // A full-time person is one member's standard week, averaged over the team.
    const fte = sum(members[k].map((m) => sum(b.people.get(m.id)?.workHours ?? []))) / (members[k].length || 1);
    const planned = next.pct > 100;
    const gap = fte > 0 ? (planned ? (next.load - next.capacity) / NEXT_WEEKS : overPerWeek) / fte : 0;
    const risky = riskyPaths.filter((p) => p.startsWith(t.path)).length;
    const g = r1(gap);
    const person = g < 0.1 ? "less than 0.1 of a full-time person" : g < 1 ? `about ${g} of a full-time person` : g === 1 ? "about 1 full-time person" : `about ${g} full-time people`;
    return {
      id: t.id,
      name: t.name,
      path: t.path,
      dept: above(t.path, "DEPARTMENT")?.id,
      department: above(t.path, "DEPARTMENT")?.name ?? "No department",
      centre: above(t.path, "CENTRE")?.name ?? "No centre",
      people: members[k].length,
      weeksOver,
      pastPct: past.pct,
      overTotal: past.over,
      overPerWeek,
      nextPct: next.pct,
      nextFree: next.free,
      gap,
      risky,
      qualifies: members[k].length > 0 && (weeksOver >= PAST_WEEKS / 2 || planned),
      summary: [
        weeksOver
          ? `${t.name} was over capacity in ${weeksOver} of the last ${PAST_WEEKS} weeks, by ${fmtHours(overPerWeek)}h a week on average.`
          : `${t.name} stayed within capacity in each of the last ${PAST_WEEKS} weeks.`,
        `The next four weeks are planned at ${next.pct}%.`,
        planned ? `That gap is ${person}.` : weeksOver ? `In the weeks it was over, the overrun was ${person}.` : "",
        risky ? `${risky} of its open tasks ${risky === 1 ? "is" : "are"} overdue or at risk.` : "",
      ]
        .filter(Boolean)
        .join(" "),
      help: "",
      row,
    };
  });

  for (const c of all) {
    if (!c.qualifies) continue;
    // A lender is a team beside this one (not its parent or sub-team) with room and no case of its own.
    const lender = all
      .filter((o) => o.id !== c.id && !!o.dept && o.dept === c.dept && !o.qualifies && o.people > 0 && o.nextPct < 75 && !o.path.startsWith(c.path) && !c.path.startsWith(o.path))
      .sort((a, z) => z.nextFree - a.nextFree)[0];
    c.help = lender
      ? `${lender.name}, in the same department, has ${Math.round(lender.nextFree)}h free over the same four weeks: consider lending before hiring.`
      : "No other team in the department has room over the same four weeks, so a hire or a reduced scope is the remaining option.";
  }
  all.sort((a, z) => Number(z.qualifies) - Number(a.qualifies) || z.weeksOver - a.weeksOver || z.nextPct - a.nextPct);
  return { today: b.today, mondays, overPct: b.rules.overloadPct, teams: all };
}

/** The numbers behind the staffing cases, one row per team. Takes no filters: it always covers every team. */
export async function staffing(): Promise<Report> {
  const { teams } = await staffingCases();
  return {
    title: "Staffing cases",
    columns: [
      "Team", "Department", "Centre", "People", "Weeks over capacity, last 6", "Utilization, last 6 weeks (%)", "Average over in those weeks (h a week)",
      "Hours over capacity, last 6 weeks (h)", "Planned utilization, next 4 weeks (%)", "Free hours, next 4 weeks (h)", "Gap (full-time people)",
      "Open tasks overdue or at risk", "Staffing case", "Summary", "What would help",
    ],
    rows: teams.map((c) => [
      c.name, c.department, c.centre, c.people, c.weeksOver, c.pastPct, r1(c.overPerWeek), r1(c.overTotal), c.nextPct, r1(c.nextFree), r1(c.gap),
      c.risky, c.qualifies ? "Yes" : "No", c.summary, c.help,
    ]),
  };
}

/** Every report by id, for the page and the export route. Look ids up with Object.hasOwn. */
export const RUN: Record<string, (i: ReportInput) => Promise<Report>> = { workload, utilization, history, timesheets, risk, staffing };

/**
 * CSV with a UTF-8 byte order mark so Excel opens it as UTF-8.
 * Text that a spreadsheet would run as a formula gets a leading apostrophe.
 */
export function toCsv(report: Report): string {
  const cell = (v: string | number) => {
    const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `﻿${[report.columns, ...report.rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
