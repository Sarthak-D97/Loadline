/**
 * Computed alerts: overload, under-use, sustained overload, task and project risk, missing timesheets.
 * Each has a stable dedupeKey so it is raised once and removed when the condition ends.
 * No Next.js imports: the seed runs this too.
 */
import { db } from "./db";
import { addDays, fmtShort, fromDay, mondayOf, planningMonday, toDay, today as getToday } from "./dates";
import { inWindow, totals } from "./engine";
import { buildLoad, getRules } from "./load";

interface Draft {
  userId: string;
  kind: string;
  severity: "INFO" | "WARN" | "CRIT";
  title: string;
  body: string;
  href: string;
  dedupeKey: string;
}

const COMPUTED = ["OVERLOAD", "UNDERLOAD", "SUSTAINED", "AT_RISK", "OVERDUE", "TIMESHEET", "PROJECT"];

// shortcut: recomputes the whole organization in one pass (fine to ~1,000 people);
// move to a scheduled job and per-unit recompute if it shows up in request timings.
export async function syncAlerts(): Promise<number> {
  const mon = planningMonday();
  const rules = await getRules();
  // Every full week the sustained-overload rule looks back over, counted from this week (not the planning week,
  // which is next week on a weekend).
  const sustainFrom = addDays(mondayOf(getToday()), -7 * rules.sustainedWeeks);
  const b = await buildLoad(undefined, sustainFrom, addDays(mon, 34));
  const { today } = b;

  const users = await db.user.findMany({
    where: { active: true },
    select: { id: true, name: true, managerId: true, memberships: { select: { unit: { select: { headId: true } } } } },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  /** The people who should hear about someone: their manager and the heads of their teams. */
  const watchers = (id: string): string[] => {
    const u = byId.get(id);
    if (!u) return [];
    const set = new Set<string>();
    if (u.managerId) set.add(u.managerId);
    for (const m of u.memberships) if (m.unit.headId) set.add(m.unit.headId);
    set.delete(id);
    return [...set];
  };

  const drafts: Draft[] = [];
  const weekEnd = addDays(mon, 6);

  for (const u of users) {
    const loads = b.loads.get(u.id);
    if (!loads || u.memberships.length === 0) continue;
    const week = totals(inWindow(loads, mon, weekEnd));
    if (week.capacity > 0 && week.pct > rules.overloadPct) {
      for (const w of watchers(u.id)) {
        drafts.push({
          userId: w,
          kind: "OVERLOAD",
          severity: "CRIT",
          title: `${u.name} is over the line`,
          body: `${week.pct}% for the week of ${fmtShort(mon)}: ${Math.round(week.over)}h above capacity.`,
          href: `/people/${u.id}`,
          dedupeKey: `overload:${u.id}:${mon}`,
        });
      }
    } else if (week.capacity > 0 && week.pct < rules.underloadPct) {
      for (const w of watchers(u.id)) {
        drafts.push({
          userId: w,
          kind: "UNDERLOAD",
          severity: "INFO",
          title: `${u.name} has room`,
          body: `${week.pct}% for the week of ${fmtShort(mon)}: ${Math.round(week.free)}h free.`,
          href: `/people/${u.id}`,
          dedupeKey: `underload:${u.id}:${mon}`,
        });
      }
    }

    // Sustained: every one of the last N full weeks above the line, by logged hours.
    let streak = 0;
    for (let i = 1; i <= rules.sustainedWeeks; i++) {
      const start = addDays(mondayOf(today), -7 * i);
      const w = totals(inWindow(loads, start, addDays(start, 6)));
      if (w.capacity > 0 && w.pct > rules.overloadPct) streak++;
    }
    if (streak >= rules.sustainedWeeks) {
      for (const w of watchers(u.id)) {
        drafts.push({
          userId: w,
          kind: "SUSTAINED",
          severity: "CRIT",
          title: `${u.name} has been over the line ${streak} weeks running`,
          body: "Sustained overload. Consider moving work or a staffing change.",
          href: `/people/${u.id}`,
          dedupeKey: `sustained:${u.id}:${mondayOf(today)}`,
        });
      }
    }
  }

  // Tasks
  const unitHeads = new Map(
    (await db.orgUnit.findMany({ select: { id: true, headId: true } })).map((u) => [u.id, u.headId]),
  );
  const unassigned = await db.task.findMany({
    where: { assigneeId: null, status: { in: ["BACKLOG", "TODO"] }, dueDate: { lte: fromDay(addDays(today, 3)) } },
    select: { id: true, key: true, title: true, unitId: true, dueDate: true },
  });
  for (const t of unassigned) {
    const head = unitHeads.get(t.unitId);
    if (!head || !t.dueDate) continue;
    const due = toDay(t.dueDate);
    drafts.push({
      userId: head,
      kind: due < today ? "OVERDUE" : "AT_RISK",
      severity: "CRIT",
      title: `${t.key} has no owner`,
      body: `${t.title}. Due ${fmtShort(due)}.`,
      href: `/tasks/${t.key}`,
      dedupeKey: `risk:${t.id}:unassigned`,
    });
  }

  const riskyByProject = new Map<string, { risky: number; open: number }>();
  for (const t of b.tasks) {
    const r = b.risk(t);
    if (t.projectId) {
      const p = riskyByProject.get(t.projectId) ?? riskyByProject.set(t.projectId, { risky: 0, open: 0 }).get(t.projectId)!;
      p.open++;
      if (r.risk === "OVERDUE" || r.risk === "AT_RISK") p.risky++;
    }
    if (!t.assigneeId || (r.risk !== "OVERDUE" && r.risk !== "AT_RISK")) continue;
    const recipients = new Set(watchers(t.assigneeId));
    if (r.risk === "OVERDUE") recipients.add(t.assigneeId);
    for (const userId of recipients) {
      drafts.push({
        userId,
        kind: r.risk,
        severity: r.risk === "OVERDUE" ? "CRIT" : "WARN",
        title: `${t.key} is ${r.risk === "OVERDUE" ? "overdue" : "at risk"}`,
        body: `${t.title}. ${r.reason}.`,
        href: `/tasks/${t.key}`,
        dedupeKey: `risk:${t.id}:${r.risk}`,
      });
    }
  }

  const projects = await db.project.findMany({
    where: { status: "ACTIVE", ownerId: { not: null } },
    select: { id: true, name: true, ownerId: true },
  });
  for (const p of projects) {
    const s = riskyByProject.get(p.id);
    if (!s || s.open < 4 || s.risky / s.open < 0.25) continue;
    drafts.push({
      userId: p.ownerId!,
      kind: "PROJECT",
      severity: "WARN",
      title: `${p.name} is at risk`,
      body: `${s.risky} of ${s.open} open tasks are overdue or at risk.`,
      href: `/projects/${p.id}`,
      dedupeKey: `project:${p.id}`,
    });
  }

  // Last week's timesheet not handed in.
  const lastMon = addDays(mondayOf(today), -7);
  const handedIn = new Set(
    (
      await db.timesheet.findMany({
        where: { weekStart: fromDay(lastMon), status: { in: ["SUBMITTED", "APPROVED"] } },
        select: { userId: true },
      })
    ).map((s) => s.userId),
  );
  for (const u of users) {
    const loads = b.loads.get(u.id);
    if (!loads || u.memberships.length === 0 || handedIn.has(u.id)) continue;
    if (totals(inWindow(loads, lastMon, addDays(lastMon, 6))).capacity === 0) continue;
    drafts.push({
      userId: u.id,
      kind: "TIMESHEET",
      severity: "WARN",
      title: "Last week's timesheet is not submitted",
      body: `Week of ${fmtShort(lastMon)}. Submit it so your hours count.`,
      href: `/me/timesheet?week=${lastMon}`,
      dedupeKey: `sheet:${u.id}:${lastMon}`,
    });
  }

  // Reconcile with what is stored.
  const unique = new Map(drafts.map((d) => [`${d.userId}|${d.dedupeKey}`, d]));
  const existing = await db.notification.findMany({
    where: { kind: { in: COMPUTED }, dedupeKey: { not: null } },
    select: { id: true, userId: true, dedupeKey: true },
  });
  const have = new Set(existing.map((e) => `${e.userId}|${e.dedupeKey}`));
  const stale = existing.filter((e) => !unique.has(`${e.userId}|${e.dedupeKey}`)).map((e) => e.id);
  const fresh = [...unique].filter(([k]) => !have.has(k)).map(([, d]) => d);

  if (stale.length) await db.notification.deleteMany({ where: { id: { in: stale } } });
  if (fresh.length) await db.notification.createMany({ data: fresh });
  await db.setting.upsert({
    where: { key: "alerts.syncedAt" },
    create: { key: "alerts.syncedAt", value: new Date().toISOString() },
    update: { value: new Date().toISOString() },
  });
  return fresh.length;
}

/** Runs the sync when the last one is older than `maxAgeMinutes`. */
export async function ensureAlertsFresh(maxAgeMinutes = 10): Promise<void> {
  const row = await db.setting.findUnique({ where: { key: "alerts.syncedAt" } });
  if (row && Date.now() - new Date(row.value).getTime() < maxAgeMinutes * 60_000) return;
  await syncAlerts();
}
