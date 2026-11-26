"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { syncAlerts } from "../alerts";
import { candidatePool } from "../assign";
import { requireMe } from "../auth";
import { db } from "../db";
import { fmtRange, fromDay, today as getToday } from "../dates";
import { canManageUnit } from "../scope";
import { day, done, fail, notify, num, str, watchersOf, type FormState } from "./shared";

/** Applies the rebalance moves the lead ticked. Each value is "taskId:toUserId". */
export async function applyRebalance(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const moves = fd.getAll("move").map(String).map((m) => m.split(":")).filter((m) => m.length === 2);
  if (!moves.length) return fail("Tick at least one move to apply.");

  let applied = 0;
  for (const [taskId, toId] of moves) {
    const task = await db.task.findUnique({
      where: { id: taskId },
      select: { id: true, key: true, title: true, status: true, unit: { select: { id: true, path: true } }, assignee: { select: { id: true, name: true } } },
    });
    if (!task || !(await canManageUnit(me, task.unit.id))) continue;
    if (task.status !== "TODO" && task.status !== "BACKLOG") continue; // started since the proposal was drawn
    const to = (await candidatePool(task.unit, true)).find((p) => p.id === toId);
    if (!to || to.id === task.assignee?.id) continue;

    await db.task.update({
      where: { id: task.id },
      data: {
        assigneeId: to.id,
        events: { create: { actorId: me.id, type: "ASSIGNED", fromValue: task.assignee?.name ?? null, toValue: to.name, note: "Rebalance", meta: JSON.stringify({ rebalance: true }) } },
      },
    });
    await notify([to.id], { kind: "ASSIGNED", title: `${task.key} was assigned to you`, body: `${task.title}. Moved to even out the team's load.`, href: `/tasks/${task.key}` }, me.id);
    await notify([task.assignee?.id], { kind: "ASSIGNED", title: `${task.key} was moved off your list`, body: `${task.title}. Now with ${to.name}.`, href: `/tasks/${task.key}` }, me.id);
    applied++;
  }
  if (!applied) return fail("None of those moves could be applied. The work may have started or changed owner.");
  await syncAlerts();
  revalidatePath("/", "layout");
  // The proposal list is gone once it is applied, so the result is carried to the page that replaces it.
  const unit = str(fd, "unit");
  redirect(`/team/rebalance?applied=${applied}${/^[\w-]+$/.test(unit) ? `&unit=${unit}` : ""}`);
}

/** An employee telling their lead they are over the line. One per day. */
export async function raiseLoadFlag(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const note = str(fd, "note").slice(0, 280);
  if (note.length < 8) return fail("Say in a sentence what is too much, so your lead can act on it.");
  const watchers = await watchersOf(me.id);
  if (!watchers.length) return fail("You have no manager on record. Ask an admin to set one.");
  const dedupeKey = `flag:${me.id}:${getToday()}`;
  for (const userId of watchers) {
    await db.notification.upsert({
      where: { userId_dedupeKey: { userId, dedupeKey } },
      create: { userId, dedupeKey, kind: "LOAD_FLAG", severity: "CRIT", title: `${me.name} raised a load flag`, body: `"${note}"`, href: `/people/${me.id}` },
      update: { body: `"${note}"`, readAt: null, createdAt: new Date() },
    });
  }
  revalidatePath("/", "layout");
  return done("Your lead has been told, with your load chart attached.");
}

export async function createRequest(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const unitId = str(fd, "unitId");
  const hours = num(fd, "hours");
  const start = day(fd, "start");
  const end = day(fd, "end");
  const skillId = str(fd, "skillId") || null;
  if (!(await canManageUnit(me, unitId))) return fail("You can only ask on behalf of a unit you run.");
  if (!Number.isFinite(hours) || hours <= 0 || hours > 400) return fail("Say how many hours you need, up to 400.");
  if (!start || !end || end < start) return fail("Pick a start and an end date, in that order.");
  if (end < getToday()) return fail("Those dates are in the past.");
  if (skillId && !(await db.skill.count({ where: { id: skillId } }))) return fail("That skill no longer exists.");

  const unit = await db.orgUnit.findUnique({ where: { id: unitId }, select: { name: true } });
  const skill = skillId ? await db.skill.findUnique({ where: { id: skillId }, select: { name: true } }) : null;
  await db.resourceRequest.create({ data: { requesterId: me.id, unitId, skillId, hours, startDate: fromDay(start), endDate: fromDay(end), note: str(fd, "note").slice(0, 500) } });
  const planners = await db.user.findMany({ where: { role: "PLANNER", active: true }, select: { id: true } });
  await notify(planners.map((p) => p.id), { kind: "REQUEST", severity: "WARN", title: `${unit?.name} is asking for ${skill?.name ?? "a person"}`, body: `${hours}h, ${fmtRange(start, end)}.`, href: "/planner/requests" }, me.id);
  revalidatePath("/", "layout");
  return done("Sent to the resource planners.");
}

export async function decideRequest(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "PLANNER" && me.role !== "ADMIN") return fail("Only a resource planner can answer requests.");
  const fulfil = str(fd, "decision") === "fulfil";
  const note = str(fd, "note").slice(0, 500);
  const proposedUserId = str(fd, "proposedUserId") || null;
  const req = await db.resourceRequest.findUnique({ where: { id: str(fd, "requestId") }, select: { id: true, status: true, requesterId: true, unit: { select: { name: true } } } });
  if (!req || req.status !== "OPEN") return fail("This request has already been answered.");
  if (fulfil && !proposedUserId) return fail("Pick the person you are lending.");
  if (!fulfil && note.length < 4) return fail("Give a short reason for declining.");
  const person = proposedUserId ? await db.user.findFirst({ where: { id: proposedUserId, active: true }, select: { id: true, name: true } }) : null;
  if (fulfil && !person) return fail("That person is no longer active.");

  await db.resourceRequest.update({ where: { id: req.id }, data: { status: fulfil ? "FULFILLED" : "DECLINED", proposedUserId: fulfil ? person!.id : null, decisionNote: note || null } });
  await notify([req.requesterId], {
    kind: "REQUEST",
    severity: fulfil ? "INFO" : "WARN",
    title: fulfil ? `${person!.name} is on loan to ${req.unit.name}` : "Your resource request was declined",
    body: note || (fulfil ? "They now appear as a candidate when you assign work." : ""),
    href: "/team/requests",
  });
  if (fulfil) await notify([person!.id], { kind: "REQUEST", title: `You are on loan to ${req.unit.name}`, body: note, href: "/me" });
  revalidatePath("/", "layout");
  return done(fulfil ? `${person!.name} is now available to ${req.unit.name}.` : "Declined.");
}

export async function cancelRequest(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const req = await db.resourceRequest.findFirst({ where: { id: str(fd, "requestId"), requesterId: me.id, status: "OPEN" } });
  if (!req) return fail("Only your own open requests can be withdrawn.");
  await db.resourceRequest.update({ where: { id: req.id }, data: { status: "CANCELLED" } });
  revalidatePath("/", "layout");
  return done("Withdrawn.");
}

export async function markRead(fd: FormData): Promise<void> {
  const me = await requireMe();
  const id = str(fd, "id");
  await db.notification.updateMany({ where: id ? { id, userId: me.id } : { userId: me.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/", "layout");
}
