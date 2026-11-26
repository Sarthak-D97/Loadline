import type { Metadata } from "next";
import { TaskTable } from "@/components/task-table";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { addDays, fmtHours, fromDay, today as getToday } from "@/lib/dates";
import { listTasks, workCounts } from "@/lib/views";

export const metadata: Metadata = { title: "My tasks" };

export default async function MyTasksPage() {
  const me = await requireMe();
  const today = getToday();
  const since = addDays(today, -30);
  const [open, done, counts] = await Promise.all([
    listTasks({ assigneeId: me.id, status: { in: ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED"] } }),
    listTasks({ assigneeId: me.id, status: "DONE", completedAt: { gte: fromDay(since) } }, { sort: "recent", take: 40 }),
    workCounts({ assigneeId: me.id }, since),
  ]);
  const active = open.filter((t) => ["IN_PROGRESS", "IN_REVIEW", "BLOCKED"].includes(t.status));
  const queued = open.filter((t) => !active.includes(t));
  const left = open.reduce((s, t) => s + t.remaining, 0);
  const onTime = done.filter((t) => t.onTime).length;

  return (
    <>
      <TitleBlock
        title="My tasks"
        sub="Everything assigned to you, most at risk first"
        stats={[
          { label: "Assigned", value: counts.assigned },
          { label: "Active", value: counts.active },
          { label: "Overdue", value: counts.overdue, tone: counts.overdue ? "over" : undefined },
          { label: "Done, 30 days", value: counts.completed },
          { label: "Effort left", value: `${fmtHours(left)}h` },
        ]}
      />
      <div className="space-y-4">
        <Panel title="Open work" aside={<span className="num">{open.length}</span>}>
          <TaskTable
            rows={[...active, ...queued]}
            today={today}
            editable
            log={(t) => active.includes(t)}
            groupBy={(t) => (active.includes(t) ? "Active" : "Queued")}
            empty={<div className="p-3.5"><Empty title="Nothing is assigned to you">New assignments land here. Set a task to In progress when you start it, so your lead can see what you are working on.</Empty></div>}
          />
        </Panel>
        <Panel title="Done in the last 30 days" aside={done.length ? <span>{onTime} of {done.length} on time</span> : undefined}>
          <TaskTable rows={done} today={today} empty={<div className="p-3.5"><Empty title="Nothing finished in the last 30 days">Tasks you mark Done are kept here as your history.</Empty></div>} />
        </Panel>
      </div>
    </>
  );
}
