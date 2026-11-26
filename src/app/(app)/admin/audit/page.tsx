import type { Metadata } from "next";
import Link from "next/link";
import { ParamSelect } from "@/components/pickers";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fromDay, today } from "@/lib/dates";

export const metadata: Metadata = { title: "Audit log" };

const PER_PAGE = 100;
const ACTION: Record<string, string> = { CREATE: "Added", UPDATE: "Changed", DELETE: "Removed", IMPORT: "Imported" };
const ENTITY: Record<string, string> = { OrgUnit: "Unit", User: "Person", Membership: "Team share", UserSkill: "Person's skill", Skill: "Skill", Holiday: "Holiday", Rules: "Alert rules", Task: "Task" };
const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ entity?: string; page?: string }> }) {
  await requireRole("ADMIN");
  const sp = await searchParams;
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const entities = (await db.auditLog.findMany({ distinct: ["entity"], select: { entity: true }, orderBy: { entity: "asc" } })).map((e) => e.entity);
  const entity = entities.includes(sp.entity ?? "") ? sp.entity : undefined;
  const where = entity ? { entity } : {};

  const [rows, matching, total, week] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { actor: { select: { name: true } } } }),
    db.auditLog.count({ where }),
    db.auditLog.count(),
    db.auditLog.count({ where: { createdAt: { gte: fromDay(addDays(today(), -7)) } } }),
  ]);
  const pages = Math.max(1, Math.ceil(matching / PER_PAGE));
  const href = (n: number) => `/admin/audit?${new URLSearchParams({ ...(entity ? { entity } : {}), page: String(n) })}`;

  return (
    <>
      <TitleBlock
        title="Audit log"
        sub="Who changed what, and when: people, units, calendars, skills, alert rules and edits to tasks. Entries cannot be changed."
        stats={[
          { label: "Entries", value: total },
          { label: "Last 7 days", value: week },
        ]}
      >
        {entities.length > 1 && <ParamSelect name="entity" label="Entity" value={entity ?? ""} clear={["page"]} options={[{ value: "", label: "Everything" }, ...entities.map((e) => ({ value: e, label: ENTITY[e] ?? e }))]} />}
      </TitleBlock>

      <Panel title={entity ? `Changes to: ${(ENTITY[entity] ?? entity).toLowerCase()}` : "All changes"} aside={<span className="num">{matching} entr{matching === 1 ? "y" : "ies"}</span>}>
        {rows.length === 0 ? (
          <div className="p-3.5">
            {matching === 0 ? (
              <Empty title="Nothing has been recorded yet">Changes made under Admin and edits to tasks are written here as they happen, with the person who made them.</Empty>
            ) : (
              <Empty title="No entries on this page" action={<Link href={href(1)} className="btn">Go to the first page</Link>}>The log has {pages} page{pages === 1 ? "" : "s"} for this filter.</Empty>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[48rem]">
              <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Entity</th><th>Summary</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="num whitespace-nowrap">{when.format(r.createdAt)}</td>
                    <td className="whitespace-nowrap">{r.actor?.name ?? <span className="text-ink-3">System</span>}</td>
                    <td><span className="tag">{ACTION[r.action] ?? r.action}</span></td>
                    <td className="whitespace-nowrap text-ink-2">{ENTITY[r.entity] ?? r.entity}</td>
                    <td>{r.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && rows.length > 0 && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm">
            <span className="num text-ink-2">Page {page} of {pages}</span>
            <span className="flex gap-1">
              {page > 1 ? <Link href={href(page - 1)} className="btn btn-sm">Previous</Link> : <span className="btn btn-sm" aria-disabled="true">Previous</span>}
              {page < pages ? <Link href={href(page + 1)} className="btn btn-sm">Next</Link> : <span className="btn btn-sm" aria-disabled="true">Next</span>}
            </span>
          </div>
        )}
      </Panel>
    </>
  );
}
