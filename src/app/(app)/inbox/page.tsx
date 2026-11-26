import type { Metadata } from "next";
import Link from "next/link";
import { Empty, TitleBlock } from "@/components/ui";
import { markRead } from "@/lib/actions/team";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { LIMIT_KINDS } from "@/lib/types";

export const metadata: Metadata = { title: "Inbox" };

const KIND: Record<string, string> = {
  OVERLOAD: "Over the line", UNDERLOAD: "Has room", SUSTAINED: "Sustained overload", AT_RISK: "At risk", OVERDUE: "Overdue", PROJECT: "Project at risk",
  TIMESHEET: "Timesheet", LEAVE: "Leave", ASSIGNED: "Assignment", LOAD_FLAG: "Load flag", REQUEST: "Resource request", COMMENT: "Comment", DONE: "Completed",
};
const ago = (d: Date) => {
  const h = Math.floor((Date.now() - d.getTime()) / 3_600_000);
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
};

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const me = await requireMe();
  const all = (await searchParams).show === "all";
  const [items, unread, total] = await Promise.all([
    db.notification.findMany({ where: { userId: me.id, ...(all ? {} : { readAt: null }) }, orderBy: [{ createdAt: "desc" }], take: 150 }),
    db.notification.count({ where: { userId: me.id, readAt: null } }),
    db.notification.count({ where: { userId: me.id } }),
  ]);
  const order = { CRIT: 0, WARN: 1, INFO: 2 } as Record<string, number>;
  const sorted = all ? items : [...items].sort((a, b) => order[a.severity] - order[b.severity] || b.createdAt.getTime() - a.createdAt.getTime());

  return (
    <>
      <TitleBlock title="Inbox" sub="Alerts and decisions addressed to you" stats={[{ label: "Unread", value: unread }, { label: "All", value: total }]}>
        <Link href={all ? "/inbox" : "/inbox?show=all"} className="btn">{all ? "Show unread only" : "Show everything"}</Link>
        {unread > 0 && (
          <form action={markRead}>
            <button type="submit" className="btn">Mark all read</button>
          </form>
        )}
      </TitleBlock>

      {sorted.length === 0 ? (
        <Empty title="You are all caught up">Alerts about overload, deadlines at risk, approvals and assignments arrive here as they happen.</Empty>
      ) : (
        <ul className="panel">
          {sorted.map((n) => (
            <li key={n.id} className={`flex items-start gap-3 border-b border-rule px-3.5 py-2.5 last:border-b-0 ${n.readAt ? "opacity-60" : ""}`}>
              <span aria-hidden className={`mt-1.5 size-2 shrink-0 ${LIMIT_KINDS.includes(n.kind) ? "bg-redline" : n.severity === "INFO" ? "border border-rule-strong" : "bg-ink"}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <Link href={n.href || "/inbox"} className="font-semibold text-ink no-underline hover:underline">{n.title}</Link>
                  <span className="ml-2 text-xs text-ink-3">{KIND[n.kind] ?? n.kind} · {ago(n.createdAt)}</span>
                </p>
                {n.body && <p className="mt-0.5 text-sm text-ink-2">{n.body}</p>}
              </div>
              {!n.readAt && (
                <form action={markRead}>
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" className="btn btn-sm btn-quiet" aria-label={`Mark "${n.title}" as read`}>Mark read</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
