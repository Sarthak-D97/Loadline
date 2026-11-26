"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { syncAlerts } from "../alerts";
import { candidatePool, recommendFor, type CandidateView, type TaskShape } from "../assign";
import { requireMe, type Me } from "../auth";
import { db } from "../db";
import { fmtShort, fromDay, toDay, today as getToday } from "../dates";
import { canManageUnit, taskScope } from "../scope";
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from "../types";
import { audit, day, done, fail, notify, num, str, type FormState } from "./shared";

const cleanSkills = (fd: FormData) => [...new Set(fd.getAll("skillIds").map(String).filter(Boolean))].slice(0, 6);

/** Live candidates for the assignment panel. */
export async function previewAssignment(unitId: string, task: TaskShape, wider: boolean): Promise<CandidateView[]> {
  const me = await requireMe();
  if (!(await canManageUnit(me, unitId))) return [];
  const unit = await db.orgUnit.findUnique({ where: { id: unitId }, select: { id: true, path: true } });
  if (!unit) return [];
  const estimate = Number.isFinite(task.estimate) ? Math.max(0, Math.min(400, task.estimate)) : 0;
  return recommendFor(unit, { ...task, estimate, skillIds: task.skillIds.slice(0, 6) }, wider);
}

async function recordAssignment(me: Me, task: { id: string; key: string; title: string; dueDate: Date | null }, fromName: string | null, to: { id: string; name: string } | null, fd: FormData) {
  const recommendedId = str(fd, "recommendedId") || null;
  const score = num(fd, "score");
  const override = !!to && !!recommendedId && recommendedId !== to.id;
  await db.taskEvent.create({
    data: {
      taskId: task.id,
      actorId: me.id,
      type: "ASSIGNED",
      fromValue: fromName,
      toValue: to?.name ?? null,
      note: str(fd, "reason") || null,
      meta: JSON.stringify({ recommendedId, score: Number.isFinite(score) ? score : null, override }),
    },
  });
  if (to) {
    await notify([to.id], {
      kind: "ASSIGNED",
      title: `${task.key} was assigned to you`,
      body: `${task.title}.${task.dueDate ? ` Due ${fmtShort(toDay(task.dueDate))}.` : ""}`,
      href: `/tasks/${task.key}`,
    }, me.id);
  }
}

/** Checks the chosen assignee is someone this unit may give work to, and that an override carries a reason. */
async function checkAssignee(unit: { id: string; path: string }, assigneeId: string, fd: FormData): Promise<{ id: string; name: string } | string> {
  const pool = await candidatePool(unit, true);
  const person = pool.find((p) => p.id === assigneeId);
  if (!person) return "That person cannot be given work in this unit. Ask the resource planner for a loan first.";
  const recommendedId = str(fd, "recommendedId");
  if (recommendedId && recommendedId !== assigneeId && str(fd, "reason").length < 4) {
    return "You chose someone other than the recommendation. Add a short reason so the decision is on record.";
  }
  return { id: person.id, name: person.name };
}

export async function createTask(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const unitId = str(fd, "unitId");
  const unit = await db.orgUnit.findUnique({ where: { id: unitId }, select: { id: true, code: true, path: true } });
  if (!unit || !(await canManageUnit(me, unitId))) return fail("You cannot create work in that unit.");

  const title = str(fd, "title");
  const estimate = num(fd, "estimate");
  const start = day(fd, "start");
  const due = day(fd, "due");
  const priority = str(fd, "priority") || "MEDIUM";
  const assigneeId = str(fd, "assigneeId");
  if (title.length < 3 || title.length > 140) return fail("Give the task a title between 3 and 140 characters.");
  if (!Number.isFinite(estimate) || estimate <= 0 || estimate > 400) return fail("Estimate the effort in hours, between 0.5 and 400.");
  if (!(PRIORITIES as readonly string[]).includes(priority)) return fail("Pick a priority.");
  if (start && due && due < start) return fail("The due date is before the start date.");

  const projectId = str(fd, "projectId") || null;
  if (projectId && !(await db.project.count({ where: { id: projectId } }))) return fail("That project no longer exists.");
  const skillIds = cleanSkills(fd);

  let assignee: { id: string; name: string } | null = null;
  if (assigneeId) {
    const checked = await checkAssignee(unit, assigneeId, fd);
    if (typeof checked === "string") return fail(checked);
    assignee = checked;
  }

  // Keys are unique per unit code; retry on the rare clash with a concurrent create.
  const base = (await db.task.count({ where: { unitId } })) + 100;
  let task: { id: string; key: string; title: string; dueDate: Date | null } | null = null;
  for (let i = 0; i < 6 && !task; i++) {
    try {
      task = await db.task.create({
        data: {
          key: `${unit.code}-${base + i}`,
          title,
          description: str(fd, "description").slice(0, 4000),
          unitId,
          projectId,
          priority,
          estimateHours: estimate,
          startDate: start ? fromDay(start) : null,
          dueDate: due ? fromDay(due) : null,
          assigneeId: assignee?.id ?? null,
          creatorId: me.id,
          status: "TODO",
          skills: { create: skillIds.map((skillId) => ({ skillId })) },
          events: { create: { actorId: me.id, type: "CREATED" } },
        },
        select: { id: true, key: true, title: true, dueDate: true },
      });
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }
  if (!task) return fail("Could not allocate a task number. Try again.");
  if (assignee) await recordAssignment(me, task, null, assignee, fd);
  await syncAlerts();
  revalidatePath("/", "layout");
  redirect(`/tasks/${task.key}`);
}

export async function assignTask(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const task = await db.task.findUnique({
    where: { id: str(fd, "taskId") },
    select: { id: true, key: true, title: true, dueDate: true, unit: { select: { id: true, path: true } }, assignee: { select: { id: true, name: true } } },
  });
  if (!task || !(await canManageUnit(me, task.unit.id))) return fail("You cannot assign this task.");
  const assigneeId = str(fd, "assigneeId");
  let to: { id: string; name: string } | null = null;
  if (assigneeId) {
    const checked = await checkAssignee(task.unit, assigneeId, fd);
    if (typeof checked === "string") return fail(checked);
    to = checked;
  }
  if ((task.assignee?.id ?? "") === (to?.id ?? "")) return fail("Nothing changed: that is already the owner.");
  await db.task.update({ where: { id: task.id }, data: { assigneeId: to?.id ?? null } });
  await recordAssignment(me, task, task.assignee?.name ?? null, to, fd);
  if (task.assignee) {
    await notify([task.assignee.id], { kind: "ASSIGNED", title: `${task.key} was moved off your list`, body: `${task.title}. Now with ${to?.name ?? "nobody yet"}.`, href: `/tasks/${task.key}` }, me.id);
  }
  await syncAlerts();
  revalidatePath("/", "layout");
  return done(to ? `Assigned to ${to.name}.` : "Owner removed.");
}

export async function setStatus(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const status = str(fd, "status");
  if (!(STATUSES as readonly string[]).includes(status)) return fail("Pick a status.");
  const task = await db.task.findUnique({ where: { id: str(fd, "taskId") }, select: { id: true, key: true, title: true, status: true, unitId: true, assigneeId: true, creatorId: true, dueDate: true } });
  if (!task) return fail("That task no longer exists.");
  const mine = task.assigneeId === me.id;
  if (!mine && !(await canManageUnit(me, task.unitId))) return fail("Only the owner or their lead can change the status.");
  if (task.status === status) return done("No change.");

  const closing = status === "DONE";
  await db.task.update({
    where: { id: task.id },
    data: {
      status,
      completedAt: closing ? new Date() : null,
      onTime: closing ? (task.dueDate ? getToday() <= toDay(task.dueDate) : null) : null,
      events: { create: { actorId: me.id, type: "STATUS", fromValue: task.status, toValue: status, note: str(fd, "note") || null } },
    },
  });
  if (status === "BLOCKED" || closing) {
    const lead = await db.orgUnit.findUnique({ where: { id: task.unitId }, select: { headId: true } });
    await notify([lead?.headId, task.creatorId], {
      kind: closing ? "DONE" : "AT_RISK",
      severity: closing ? "INFO" : "WARN",
      title: `${task.key} is ${closing ? "done" : "blocked"}`,
      body: `${task.title}. Marked by ${me.name}.`,
      href: `/tasks/${task.key}`,
    }, me.id);
  }
  revalidatePath("/", "layout");
  return done(`Marked ${STATUS_LABEL[status].toLowerCase()}.`);
}

export async function updateTask(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const task = await db.task.findUnique({ where: { id: str(fd, "taskId") } });
  if (!task || !(await canManageUnit(me, task.unitId))) return fail("You cannot edit this task.");

  const title = str(fd, "title");
  const estimate = num(fd, "estimate");
  const start = day(fd, "start");
  const due = day(fd, "due");
  const priority = str(fd, "priority");
  if (title.length < 3 || title.length > 140) return fail("Give the task a title between 3 and 140 characters.");
  if (!Number.isFinite(estimate) || estimate <= 0 || estimate > 400) return fail("Estimate the effort in hours, between 0.5 and 400.");
  if (!(PRIORITIES as readonly string[]).includes(priority)) return fail("Pick a priority.");
  if (start && due && due < start) return fail("The due date is before the start date.");

  const events: { type: string; fromValue: string | null; toValue: string | null }[] = [];
  if (estimate !== task.estimateHours) events.push({ type: "ESTIMATE", fromValue: `${task.estimateHours}h`, toValue: `${estimate}h` });
  const oldDue = task.dueDate ? toDay(task.dueDate) : null;
  if (due !== oldDue) events.push({ type: "DUE", fromValue: oldDue ? fmtShort(oldDue) : null, toValue: due ? fmtShort(due) : null });
  if (priority !== task.priority) events.push({ type: "PRIORITY", fromValue: PRIORITY_LABEL[task.priority], toValue: PRIORITY_LABEL[priority] });

  await db.task.update({
    where: { id: task.id },
    data: {
      title,
      description: str(fd, "description").slice(0, 4000),
      estimateHours: estimate,
      priority,
      startDate: start ? fromDay(start) : null,
      dueDate: due ? fromDay(due) : null,
      events: { create: events.map((e) => ({ ...e, actorId: me.id })) },
    },
  });
  await audit(me, "UPDATE", "Task", `Edited ${task.key}`, task.id);
  await syncAlerts();
  revalidatePath("/", "layout");
  return done("Saved.");
}

export async function addComment(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const body = str(fd, "body");
  if (body.length < 1) return fail("Write something first.");
  if (body.length > 2000) return fail("Keep comments under 2,000 characters.");
  const task = await db.task.findFirst({ where: { id: str(fd, "taskId"), ...taskScope(me) }, select: { id: true, key: true, title: true, assigneeId: true, creatorId: true } });
  if (!task) return fail("You cannot comment on this task.");
  await db.taskEvent.create({ data: { taskId: task.id, actorId: me.id, type: "COMMENT", note: body } });
  await notify([task.assigneeId, task.creatorId], { kind: "COMMENT", title: `${me.name} commented on ${task.key}`, body: body.slice(0, 140), href: `/tasks/${task.key}` }, me.id);
  revalidatePath(`/tasks/${task.key}`);
  return done("Comment added.");
}
