"use server";

import { revalidatePath } from "next/cache";
import { syncAlerts } from "../alerts";
import { requireMe } from "../auth";
import { db } from "../db";
import { diffDays, fmtRange, fromDay, toDay, today as getToday } from "../dates";
import { canApproveFor } from "../scope";
import { LEAVE_LABEL, LEAVE_TYPES } from "../types";
import { day, done, fail, notify, str, type FormState } from "./shared";

export async function requestLeave(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const type = str(fd, "type");
  const start = day(fd, "start");
  const end = day(fd, "end") ?? start;
  const halfDay = fd.get("halfDay") === "on";
  if (!(LEAVE_TYPES as readonly string[]).includes(type)) return fail("Pick a leave type.");
  if (!start || !end) return fail("Pick the dates.");
  if (end < start) return fail("The last day is before the first day.");
  if (start < getToday()) return fail("Leave cannot start in the past.");
  if (diffDays(start, end) > 30) return fail("Request at most 30 days at a time.");
  if (halfDay && start !== end) return fail("A half day has to be a single date.");

  const clash = await db.leave.count({
    where: { userId: me.id, status: { in: ["PENDING", "APPROVED"] }, startDate: { lte: fromDay(end) }, endDate: { gte: fromDay(start) } },
  });
  if (clash) return fail("You already have leave on some of those dates.");

  await db.leave.create({ data: { userId: me.id, type, startDate: fromDay(start), endDate: fromDay(end), halfDay, reason: str(fd, "reason").slice(0, 280) } });
  await notify([me.managerId], { kind: "LEAVE", title: `${me.name} asked for leave`, body: `${LEAVE_LABEL[type]}, ${fmtRange(start, end)}${halfDay ? " (half day)" : ""}.`, href: "/team/approvals" });
  revalidatePath("/", "layout");
  return done(me.managerId ? "Sent to your manager for approval." : "Request saved. An admin will review it.");
}

export async function cancelLeave(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const leave = await db.leave.findFirst({ where: { id: str(fd, "leaveId"), userId: me.id } });
  if (!leave) return fail("That request no longer exists.");
  const upcoming = toDay(leave.startDate) > getToday();
  if (leave.status !== "PENDING" && !(leave.status === "APPROVED" && upcoming)) return fail("Only pending or upcoming leave can be cancelled.");
  await db.leave.update({ where: { id: leave.id }, data: { status: "CANCELLED" } });
  if (leave.status === "APPROVED") {
    await notify([me.managerId], { kind: "LEAVE", title: `${me.name} cancelled approved leave`, body: fmtRange(toDay(leave.startDate), toDay(leave.endDate)), href: `/people/${me.id}` });
    await syncAlerts();
  }
  revalidatePath("/", "layout");
  return done("Cancelled.");
}

export async function decideLeave(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const approve = str(fd, "decision") === "approve";
  const note = str(fd, "note").slice(0, 500);
  const leave = await db.leave.findUnique({ where: { id: str(fd, "leaveId") } });
  if (!leave || !(await canApproveFor(me, leave.userId))) return fail("You cannot decide this request.");
  if (leave.status !== "PENDING") return fail("This request has already been decided.");
  if (!approve && note.length < 4) return fail("Give a short reason for declining.");

  await db.leave.update({ where: { id: leave.id }, data: { status: approve ? "APPROVED" : "REJECTED", approverId: me.id, decidedAt: new Date(), decisionNote: note || null } });
  await notify([leave.userId], {
    kind: "LEAVE",
    severity: approve ? "INFO" : "WARN",
    title: approve ? "Your leave was approved" : "Your leave was declined",
    body: `${fmtRange(toDay(leave.startDate), toDay(leave.endDate))}.${note ? ` ${me.name}: ${note}` : ""}`,
    href: "/me/leave",
  });
  if (approve) await syncAlerts(); // capacity just changed, so risk may have too
  revalidatePath("/", "layout");
  return done(approve ? "Approved. Capacity is updated." : "Declined.");
}
