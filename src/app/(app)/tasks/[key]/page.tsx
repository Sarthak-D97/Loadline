import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignPanel } from "@/components/assign-panel";
import { ActionForm, Submit } from "@/components/form";
import { QuickLog, StatusSelect } from "@/components/task-bits";
import { Due } from "@/components/task-table";
import { Beam, Initials, Panel, Priority, RiskTag, StatusMark, TitleBlock } from "@/components/ui";
import { addComment, assignTask, updateTask } from "@/lib/actions/tasks";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtFull, fmtHours, toDay, today as getToday } from "@/lib/dates";
import { canManageUnit, taskScope } from "@/lib/scope";
import { PRIORITIES, PRIORITY_LABEL, STATUS_LABEL } from "@/lib/types";
import { listTasks } from "@/lib/views";

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  return { title: (await params).key.toUpperCase() };
}

const stamp = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function describe(e: { type: string; fromValue: string | null; toValue: string | null; note: string | null; meta: string | null }): { text: string; detail?: string } {
  const meta = e.meta ? (JSON.parse(e.meta) as { score?: number | null; override?: boolean; rebalance?: boolean }) : {};
  switch (e.type) {
    case "CREATED":
      return { text: "created this task" };
    case "ASSIGNED": {
      const to = e.toValue ? `assigned it to ${e.toValue}` : "removed the owner";
      const how = meta.rebalance ? " as part of a rebalance" : meta.override ? ", overruling the recommendation" : meta.score ? `, the recommended owner (fit ${meta.score})` : "";
      return { text: `${to}${e.fromValue && e.toValue ? ` from ${e.fromValue}` : ""}${how}`, detail: meta.rebalance ? undefined : (e.note ?? undefined) };
    }
    case "STATUS":
      return { text: `moved it from ${STATUS_LABEL[e.fromValue ?? ""] ?? e.fromValue} to ${STATUS_LABEL[e.toValue ?? ""] ?? e.toValue}`, detail: e.note ?? undefined };
    case "ESTIMATE":
      return { text: `changed the estimate from ${e.fromValue} to ${e.toValue}` };
    case "DUE":
      return { text: `moved the due date from ${e.fromValue ?? "no date"} to ${e.toValue ?? "no date"}` };
    case "PRIORITY":
      return { text: `changed priority from ${e.fromValue} to ${e.toValue}` };
    default:
      return { text: "commented", detail: e.note ?? undefined };
  }
}

export default async function TaskPage({ params }: { params: Promise<{ key: string }> }) {
  const me = await requireMe();
  const key = (await params).key.toUpperCase();
  const task = await db.task.findFirst({
    where: { key, ...taskScope(me) },
    include: {
      unit: { select: { id: true, name: true, path: true } },
      project: { select: { id: true, name: true } },
      assignee: { select: { id: true, name: true, title: true } },
      creator: { select: { name: true } },
      skills: { select: { skill: { select: { id: true, name: true } } } },
      events: { orderBy: { createdAt: "desc" }, include: { actor: { select: { name: true } } } },
    },
  });
  if (!task) notFound();

  const today = getToday();
  const [[row], canManage, byPerson] = await Promise.all([
    listTasks({ id: task.id }),
    canManageUnit(me, task.unit.id),
    db.timeEntry.groupBy({ by: ["userId"], where: { taskId: task.id }, _sum: { hours: true } }),
  ]);
  const loggers = await db.user.findMany({ where: { id: { in: byPerson.map((b) => b.userId) } }, select: { id: true, name: true } });
  const mine = task.assigneeId === me.id;
  const open = task.status !== "DONE" && task.status !== "CANCELLED";
  const due = task.dueDate ? toDay(task.dueDate) : null;
  const start = task.startDate ? toDay(task.startDate) : null;

  return (
    <>
      <TitleBlock
        title={task.title}
        sub={
          <span className="num">
            {task.key} · {task.unit.name}
            {task.project && <> · <Link href={`/projects/${task.project.id}`} className="text-ink-2">{task.project.name}</Link></>}
          </span>
        }
        stats={[
          { label: "Status", value: <span className="text-lg"><StatusMark status={task.status} /></span> },
          { label: "Due", value: <span className="text-lg"><Due due={due} today={today} status={task.status} /></span> },
          { label: "Logged", value: `${fmtHours(row.logged)} of ${fmtHours(task.estimateHours)}h`, tone: row.logged > task.estimateHours ? "over" : undefined },
          { label: "Priority", value: <span className="inline-flex items-center gap-2 text-lg"><Priority priority={task.priority} />{PRIORITY_LABEL[task.priority]}</span> },
        ]}
      />

      {row.risk.risk !== "OK" && (
        <p className={`mb-4 flex flex-wrap items-center gap-2 border px-3.5 py-2.5 text-sm ${row.risk.risk === "WATCH" ? "border-ink bg-sheet" : "border-redline-ink bg-redline-wash"}`}>
          <RiskTag risk={row.risk.risk} /> {row.risk.reason}.
        </p>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          {task.description && (
            <Panel title="Details">
              <p className="max-w-[72ch] whitespace-pre-wrap p-3.5 text-sm leading-relaxed">{task.description}</p>
            </Panel>
          )}

          {canManage && open && (
            <section id="assign" className="panel scroll-mt-4">
              <ActionForm action={assignTask} noteClassName="border-t border-rule-strong px-3.5 py-2.5">
                <input type="hidden" name="taskId" value={task.id} />
                <div className="panel-head">
                  <h2 className="panel-title">{task.assignee ? "Reassign" : "Find an owner"}</h2>
                  <Submit className="btn btn-plate">{task.assignee ? "Reassign" : "Assign"}</Submit>
                </div>
                <AssignPanel
                  unitId={task.unit.id}
                  today={today}
                  currentId={task.assigneeId ?? ""}
                  shape={{ estimate: row.remaining || task.estimateHours, start, due, skillIds: task.skills.map((s) => s.skill.id) }}
                />
              </ActionForm>
            </section>
          )}

          <Panel title="History" aside={<span className="num">{task.events.length} entr{task.events.length === 1 ? "y" : "ies"}</span>}>
            <ActionForm action={addComment} resetOnOk className="flex flex-wrap items-start gap-2 border-b border-rule-strong p-3.5" noteClassName="w-full">
              <input type="hidden" name="taskId" value={task.id} />
              <label className="sr-only" htmlFor="body">Comment</label>
              <input id="body" name="body" required maxLength={2000} className="field min-w-0 flex-1" placeholder="Add a comment for everyone on this task" />
              <Submit>Comment</Submit>
            </ActionForm>
            <ol>
              {task.events.map((e) => {
                const d = describe(e);
                return (
                  <li key={e.id} className="flex gap-3 border-b border-rule px-3.5 py-2.5 last:border-b-0">
                    <Initials name={e.actor?.name ?? "System"} size={26} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <span className="font-semibold">{e.actor?.name ?? "Loadline"}</span> {d.text}
                        <time className="num ml-2 text-xs text-ink-3" dateTime={e.createdAt.toISOString()}>{stamp.format(e.createdAt)}</time>
                      </p>
                      {d.detail && <p className={`mt-1 max-w-[72ch] text-sm ${e.type === "COMMENT" ? "whitespace-pre-wrap" : "text-ink-2"}`}>{e.type === "COMMENT" ? d.detail : `Reason: ${d.detail}`}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Owner">
            <div className="p-3.5">
              {task.assignee ? (
                <div className="flex items-center gap-2.5">
                  <Initials name={task.assignee.name} size={34} />
                  <div className="min-w-0">
                    <Link href={`/people/${task.assignee.id}`} className="block truncate font-semibold text-ink no-underline hover:underline">{task.assignee.name}</Link>
                    <span className="block truncate text-xs text-ink-3">{task.assignee.title}</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm"><span className="tag tag-ink mr-2">No owner</span>Nobody is carrying this yet.</p>
              )}
              {(mine || canManage) && open && (
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule pt-3">
                  <StatusSelect taskId={task.id} status={task.status} title={task.title} />
                  {mine && <QuickLog taskId={task.id} title={task.title} />}
                </div>
              )}
            </div>
          </Panel>

          <Panel title="Effort">
            <div className="space-y-2 p-3.5 text-sm">
              <Beam load={row.logged} capacity={task.estimateHours} />
              <p className="num text-ink-2">{fmtHours(row.logged)}h logged of {fmtHours(task.estimateHours)}h estimated{open && <>, {fmtHours(row.remaining)}h left</>}</p>
              {loggers.length > 0 && (
                <ul className="border-t border-rule pt-2">
                  {byPerson.map((b) => (
                    <li key={b.userId} className="flex justify-between py-0.5">
                      <span>{loggers.find((l) => l.id === b.userId)?.name}</span>
                      <span className="num">{fmtHours(b._sum.hours ?? 0)}h</span>
                    </li>
                  ))}
                </ul>
              )}
              {task.skills.length > 0 && (
                <p className="flex flex-wrap gap-1 border-t border-rule pt-2">
                  {task.skills.map((s) => <span key={s.skill.id} className="tag">{s.skill.name}</span>)}
                </p>
              )}
            </div>
          </Panel>

          {canManage ? (
            <Panel title="Edit">
              <ActionForm action={updateTask} className="space-y-3 p-3.5">
                <input type="hidden" name="taskId" value={task.id} />
                <div>
                  <label className="label" htmlFor="title">Title</label>
                  <input id="title" name="title" required minLength={3} maxLength={140} defaultValue={task.title} className="field" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label" htmlFor="estimate">Estimate, hours</label>
                    <input id="estimate" name="estimate" type="number" required min="0.5" max="400" step="0.5" defaultValue={task.estimateHours} className="field num" />
                  </div>
                  <div>
                    <label className="label" htmlFor="priority">Priority</label>
                    <select id="priority" name="priority" defaultValue={task.priority} className="field">
                      {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="start">Start</label>
                    <input id="start" name="start" type="date" defaultValue={start ?? ""} className="field num" />
                  </div>
                  <div>
                    <label className="label" htmlFor="due">Due</label>
                    <input id="due" name="due" type="date" defaultValue={due ?? ""} className="field num" />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="description">Details</label>
                  <textarea id="description" name="description" maxLength={4000} defaultValue={task.description} className="field" />
                </div>
                <Submit>Save changes</Submit>
              </ActionForm>
            </Panel>
          ) : (
            <Panel title="Dates">
              <dl className="text-sm">
                {[["Created", `${fmtFull(toDay(task.createdAt))}${task.creator ? ` by ${task.creator.name}` : ""}`], ["Start", start ? fmtFull(start) : "Not set"], ["Due", due ? fmtFull(due) : "Not set"]].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[5rem_1fr] gap-3 border-b border-rule px-3.5 py-2 last:border-b-0">
                    <dt className="text-ink-3">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
