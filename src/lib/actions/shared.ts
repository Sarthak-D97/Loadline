/** Helpers shared by the server actions. Not a "use server" file: nothing here is callable from the browser. */
import type { Me } from "../auth";
import { db } from "../db";
import type { Day } from "../dates";

/** What a form action reports back to the form that called it. */
export type FormState = { ok?: string; error?: string } | null;
export const fail = (error: string): FormState => ({ error });
export const done = (ok: string): FormState => ({ ok });

export const str = (fd: FormData, key: string): string => String(fd.get(key) ?? "").trim();
export const num = (fd: FormData, key: string): number => Number(String(fd.get(key) ?? "").trim() || NaN);
export const day = (fd: FormData, key: string): Day | null => {
  const v = str(fd, key);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
};

export const audit = (me: Me, action: string, entity: string, summary: string, entityId?: string) =>
  db.auditLog.create({ data: { actorId: me.id, action, entity, summary, entityId } });

export async function notify(
  userIds: (string | null | undefined)[],
  n: { kind: string; title: string; body?: string; href?: string; severity?: "INFO" | "WARN" | "CRIT" },
  except?: string,
): Promise<void> {
  const ids = [...new Set(userIds.filter((x): x is string => !!x && x !== except))];
  if (!ids.length) return;
  await db.notification.createMany({
    data: ids.map((userId) => ({ userId, kind: n.kind, title: n.title, body: n.body ?? "", href: n.href ?? "", severity: n.severity ?? "INFO" })),
  });
}

/** The people who watch over someone: their manager and the heads of their teams. */
export async function watchersOf(userId: string): Promise<string[]> {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { managerId: true, memberships: { select: { unit: { select: { headId: true } } } } },
  });
  if (!u) return [];
  const set = new Set<string>();
  if (u.managerId) set.add(u.managerId);
  for (const m of u.memberships) if (m.unit.headId) set.add(m.unit.headId);
  set.delete(userId);
  return [...set];
}
