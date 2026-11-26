import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { ParamSelect } from "@/components/pickers";
import { TaskTable } from "@/components/task-table";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fromDay, today as getToday } from "@/lib/dates";
import { projectScope, resolveUnit, unitMembers } from "@/lib/scope";
import { unitOptions } from "@/lib/teamview";
import { STATUS_LABEL, UNIT_LABEL } from "@/lib/types";
import { listTasks, workCounts } from "@/lib/views";

export const metadata: Metadata = { title: "Tasks" };

const OPEN = ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED"];

export default async function TeamTasksPage({ searchParams }: { searchParams: Promise<{ unit?: string; status?: string; owner?: string; project?: string; risk?: string; q?: string; show?: string }> }) {
  const me = await requireMe();
  const sp = await searchParams;
  const scope = await resolveUnit(me, sp.unit);
  if (!scope) notFound();
  const { unit, units } = scope;
  const today = getToday();
  const since = addDays(today, -30);
  const inUnit: Prisma.TaskWhereInput = { unit: { path: { startsWith: unit.path } } };

  const status = sp.status ?? "open";
  const where: Prisma.TaskWhereInput = {
    ...inUnit,
    ...(status === "open" ? { status: { in: OPEN } } : status === "done" ? { status: "DONE", completedAt: { gte: fromDay(since) } } : status in STATUS_LABEL ? { status } : {}),
    ...(sp.owner === "none" ? { assigneeId: null } : sp.owner ? { assigneeId: sp.owner } : {}),
    ...(sp.project ? { projectId: sp.project } : {}),
    ...(sp.q ? { OR: [{ title: { contains: sp.q } }, { key: { contains: sp.q.toUpperCase() } }] } : {}),
  };

  const [rows, counts, members, projects] = await Promise.all([
    listTasks(where, { take: 400, sort: status === "done" ? "recent" : "risk" }),
    workCounts(inUnit, since),
    unitMembers(unit.path),
    db.project.findMany({ where: projectScope(me), orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const shown = sp.risk ? rows.filter((r) => r.risk.risk === "OVERDUE" || r.risk.risk === "AT_RISK") : rows;
  const atRisk = rows.filter((r) => r.risk.risk === "AT_RISK").length;
  const cap = sp.show === "all" ? shown.length : 60;

  return (
    <>
      <TitleBlock
        title="Tasks"
        sub={`${unit.name} · ${UNIT_LABEL[unit.type].toLowerCase()}`}
        stats={[
          { label: "Assigned", value: counts.assigned },
          { label: "Active", value: counts.active },
          { label: "Overdue", value: counts.overdue, tone: counts.overdue ? "over" : undefined },
          { label: "At risk", value: status === "open" ? atRisk : "–", tone: status === "open" && atRisk ? "over" : undefined },
          { label: "Done, 30 days", value: counts.completed },
        ]}
      >
        {me.canManage && <Link href={`/team/tasks/new?unit=${unit.id}`} className="btn btn-plate self-end"><Plus size={15} aria-hidden />Assign work</Link>}
      </TitleBlock>

      <Panel
        title={sp.risk ? "Overdue and at risk" : "All work"}
        aside={<span className="num">{shown.length}{rows.length === 400 ? "+" : ""} task{shown.length === 1 ? "" : "s"}</span>}
      >
        <div className="no-print flex flex-wrap items-end gap-3 border-b border-rule-strong px-3.5 py-2.5">
          {units.length > 1 && <ParamSelect name="unit" label="Scope" value={unit.id} options={unitOptions(units)} clear={["owner"]} />}
          <ParamSelect name="status" label="Status" value={status} options={[{ value: "open", label: "Open" }, ...OPEN.map((s) => ({ value: s, label: STATUS_LABEL[s] })), { value: "done", label: "Done, last 30 days" }]} />
          <ParamSelect name="owner" label="Owner" value={sp.owner ?? ""} options={[{ value: "", label: "Anyone" }, { value: "none", label: "No owner" }, ...members.map((m) => ({ value: m.id, label: m.name }))]} />
          <ParamSelect name="project" label="Project" value={sp.project ?? ""} options={[{ value: "", label: "Any project" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} />
          <ParamSelect name="risk" label="Show" value={sp.risk ?? ""} options={[{ value: "", label: "Everything" }, { value: "1", label: "Overdue and at risk" }]} />
          <form className="flex items-end gap-1">
            {Object.entries(sp).filter(([k, v]) => k !== "q" && v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <label className="inline-flex flex-col gap-0.5">
              <span className="tb-label">Search</span>
              <input name="q" defaultValue={sp.q ?? ""} className="field w-44" placeholder="Title or number" />
            </label>
            <button type="submit" className="btn">Search</button>
          </form>
        </div>
        <TaskTable
          rows={shown}
          limit={cap}
          today={today}
          owner
          unit={units.length > 1}
          editable={me.canManage}
          empty={
            <div className="p-3.5">
              <Empty title="No tasks match these filters" action={<Link href={`/team/tasks?unit=${unit.id}`} className="btn">Clear filters</Link>}>
                Change the status or owner filter, or clear them to see all open work in {unit.name}.
              </Empty>
            </div>
          }
        />
        {shown.length > cap && (
          <p className="no-print flex flex-wrap items-center gap-3 border-t border-rule-strong px-3.5 py-2.5 text-sm text-ink-2">
            Showing the {cap} most pressing of {shown.length}.
            <Link href={`/team/tasks?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v)), show: "all" })}`} className="btn btn-sm">Show all {shown.length}</Link>
          </p>
        )}
      </Panel>
    </>
  );
}
