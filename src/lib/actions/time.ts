"use server";

import { revalidatePath } from "next/cache";
import { requireMe, type Me } from "../auth";
import { db } from "../db";
import { addDays, fmtShort, fromDay, mondayOf, toDay, today as getToday, weekdayIdx, type Day } from "../dates";
import { canApproveFor } from "../scope";
import { TIME_CATEGORIES } from "../types";
import { day, done, fail, notify, num, str, type FormState } from "./shared";

const LOCKED = ["SUBMITTED", "APPROVED"];
const isLocked = async (userId: string, weekStart: Day) =>
  (await db.timesheet.count({ where: { userId, weekStart: fromDay(weekStart), status: { in: LOCKED } } })) > 0;

/** Tasks a person may log against: ones they own, or ones they have already logged time on. */
async function loggable(me: Me, taskIds: string[]): Promise<Set<string>> {
  if (!taskIds.length) return new Set();
  const rows = await db.task.findMany({
    where: { id: { in: taskIds }, OR: [{ assigneeId: me.id }, { entries: { some: { userId: me.id } } }] },
    select: { id: true },
  });
  return new Set(rows.map((r) => r.id));
}

/** Quick log from Today or a task: adds hours on one day. */
export async function logTime(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const date = day(fd, "date") ?? getToday();
  const hours = num(fd, "hours");
  const taskId = str(fd, "taskId") || null;
  const category = str(fd, "category") || null;
  if (!Number.isFinite(hours) || hours <= 0 || hours > 16) return fail("Enter hours between 0.25 and 16.");
  if (date > getToday()) return fail("Time can only be logged for today or earlier.");
  if (!taskId && !(TIME_CATEGORIES as readonly string[]).includes(category ?? "")) return fail("Pick a task or a category.");
  if (taskId && !(await loggable(me, [taskId])).has(taskId)) return fail("You can only log time on your own tasks.");
  if (await isLocked(me.id, mondayOf(date))) return fail(`The week of ${fmtShort(mondayOf(date))} is already submitted.`);

  const sum = await db.timeEntry.aggregate({ where: { userId: me.id, date: fromDay(date) }, _sum: { hours: true } });
  if ((sum._sum.hours ?? 0) + hours > 24) return fail("That would put more than 24 hours on one day.");

  await db.timeEntry.create({
    data: { userId: me.id, taskId, category: taskId ? null : category, date: fromDay(date), hours: Math.round(hours * 4) / 4, note: str(fd, "note").slice(0, 280) || null },
  });
  revalidatePath("/", "layout");
  return done(`Logged ${Math.round(hours * 4) / 4}h.`);
}

export interface WeekCell {
  /** A task id, or "cat:MEETING" style key for non-task time. */
  row: string;
  day: Day;
  hours: number;
}

/** Replaces the signed-in person's entries for one week with the grid they see. */
export async function saveWeek(weekStart: Day, cells: WeekCell[]): Promise<FormState> {
  const me = await requireMe();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart) || weekdayIdx(weekStart) !== 0) return fail("That is not the start of a week.");
  if (await isLocked(me.id, weekStart)) return fail("This week is submitted. Recall it before making changes.");
  const weekEnd = addDays(weekStart, 6);
  const today = getToday();

  const clean = cells.filter((c) => Number.isFinite(c.hours) && c.hours > 0);
  const perDay = new Map<Day, number>();
  for (const c of clean) {
    if (c.day < weekStart || c.day > weekEnd) return fail("An entry falls outside this week.");
    if (c.day > today) return fail("Time can only be logged for today or earlier.");
    if (c.hours > 24) return fail("No single entry can be more than 24 hours.");
    perDay.set(c.day, (perDay.get(c.day) ?? 0) + c.hours);
  }
  for (const [d, h] of perDay) if (h > 24) return fail(`${fmtShort(d)} adds up to more than 24 hours.`);

  const taskIds = [...new Set(clean.filter((c) => !c.row.startsWith("cat:")).map((c) => c.row))];
  const allowed = await loggable(me, taskIds);
  for (const c of clean) {
    if (c.row.startsWith("cat:")) {
      if (!(TIME_CATEGORIES as readonly string[]).includes(c.row.slice(4))) return fail("Unknown category.");
    } else if (!allowed.has(c.row)) return fail("You can only log time on your own tasks.");
  }

  await db.$transaction([
    db.timeEntry.deleteMany({ where: { userId: me.id, date: { gte: fromDay(weekStart), lte: fromDay(weekEnd) } } }),
    db.timeEntry.createMany({
      data: clean.map((c) => ({
        userId: me.id,
        taskId: c.row.startsWith("cat:") ? null : c.row,
        category: c.row.startsWith("cat:") ? c.row.slice(4) : null,
        date: fromDay(c.day),
        hours: Math.round(c.hours * 4) / 4,
      })),
    }),
  ]);
  revalidatePath("/", "layout");
  return done("Saved.");
}

export async function submitWeek(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const weekStart = day(fd, "weekStart");
  if (!weekStart || weekdayIdx(weekStart) !== 0) return fail("That is not the start of a week.");
  if (weekStart > getToday()) return fail("That week has not started yet.");
  if (await isLocked(me.id, weekStart)) return fail("This week is already submitted.");
  const total = await db.timeEntry.aggregate({ where: { userId: me.id, date: { gte: fromDay(weekStart), lte: fromDay(addDays(weekStart, 6)) } }, _sum: { hours: true } });
  if (!total._sum.hours) return fail("There is nothing logged for this week yet.");

  await db.timesheet.upsert({
    where: { userId_weekStart: { userId: me.id, weekStart: fromDay(weekStart) } },
    create: { userId: me.id, weekStart: fromDay(weekStart), status: "SUBMITTED", submittedAt: new Date() },
    update: { status: "SUBMITTED", submittedAt: new Date(), note: null, approverId: null, decidedAt: null },
  });
  await db.notification.deleteMany({ where: { userId: me.id, dedupeKey: `sheet:${me.id}:${weekStart}` } });
  await notify([me.managerId], { kind: "TIMESHEET", title: `${me.name} submitted a timesheet`, body: `Week of ${fmtShort(weekStart)}: ${total._sum.hours}h.`, href: "/team/approvals" });
  revalidatePath("/", "layout");
  return done("Submitted for approval.");
}

export async function recallWeek(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const weekStart = day(fd, "weekStart");
  if (!weekStart) return fail("That is not the start of a week.");
  const sheet = await db.timesheet.findUnique({ where: { userId_weekStart: { userId: me.id, weekStart: fromDay(weekStart) } } });
  if (!sheet || sheet.status !== "SUBMITTED") return fail("Only a submitted, not yet approved week can be recalled.");
  await db.timesheet.update({ where: { id: sheet.id }, data: { status: "DRAFT", submittedAt: null } });
  revalidatePath("/", "layout");
  return done("Recalled. You can edit it again.");
}

export async function decideSheet(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const approve = str(fd, "decision") === "approve";
  const note = str(fd, "note").slice(0, 500);
  const sheet = await db.timesheet.findUnique({ where: { id: str(fd, "sheetId") }, select: { id: true, userId: true, status: true, weekStart: true } });
  if (!sheet || !(await canApproveFor(me, sheet.userId))) return fail("You cannot decide this timesheet.");
  if (sheet.status !== "SUBMITTED") return fail("This timesheet has already been decided.");
  if (!approve && note.length < 4) return fail("Say what needs fixing so it can be corrected.");

  await db.timesheet.update({ where: { id: sheet.id }, data: { status: approve ? "APPROVED" : "RETURNED", approverId: me.id, decidedAt: new Date(), note: note || null } });
  const week = toDay(sheet.weekStart);
  await notify([sheet.userId], {
    kind: "TIMESHEET",
    severity: approve ? "INFO" : "WARN",
    title: approve ? "Your timesheet was approved" : "Your timesheet was returned",
    body: `Week of ${fmtShort(week)}.${note ? ` ${me.name}: ${note}` : ""}`,
    href: `/me/timesheet?week=${week}`,
  });
  revalidatePath("/", "layout");
  return done(approve ? "Approved." : "Returned with your note.");
}
