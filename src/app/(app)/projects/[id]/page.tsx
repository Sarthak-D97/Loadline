import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Due, TaskTable } from "@/components/task-table";
import { Empty, Meter, Panel, PersonLink, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtHours, today as getToday } from "@/lib/dates";
import { HEALTH_LABEL, projectViews } from "@/lib/projects";
import { projectScope } from "@/lib/scope";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await db.project.findUnique({ where: { id: (await params).id }, select: { name: true } });
  return { title: p?.name ?? "Project" };
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMe();
  const [p] = await projectViews({ id: (await params).id, ...projectScope(me) });
  if (!p) notFound();
  const today = getToday();

  const people = new Map<string, { id: string; name: string; open: number; left: number; risky: number }>();
  for (const t of p.tasks) {
    if (!t.assignee) continue;
    const row = people.get(t.assignee.id) ?? people.set(t.assignee.id, { ...t.assignee, open: 0, left: 0, risky: 0 }).get(t.assignee.id)!;
    row.open++;
    row.left += t.remaining;
    if (t.risk.risk === "OVERDUE" || t.risk.risk === "AT_RISK") row.risky++;
  }
  const crew = [...people.values()].sort((a, b) => b.left - a.left);
  const atRisk = p.health === "AT_RISK";

  return (
    <>
      <TitleBlock
        title={p.name}
        sub={<span>{p.unit}{p.owner && <> · owned by <Link href={`/people/${p.owner.id}`} className="text-ink-2">{p.owner.name}</Link></>} · <span className="num">{p.code}</span></span>}
        stats={[
          { label: "Health", value: <span className="text-lg">{HEALTH_LABEL[p.health]}</span>, tone: atRisk ? "over" : undefined },
          { label: "Due", value: <span className="text-lg"><Due due={p.due} today={today} /></span> },
          { label: "Tasks done", value: `${p.done} of ${p.done + p.open}` },
          { label: "At risk", value: p.risky, tone: p.risky ? "over" : undefined },
          { label: "Hours", value: `${fmtHours(Math.round(p.logged))} of ${fmtHours(Math.round(p.estimate))}h` },
        ]}
      />
      <p className={`mb-4 border px-3.5 py-2.5 text-sm ${atRisk ? "border-redline-ink bg-redline-wash" : p.health === "WATCH" ? "border-ink bg-sheet" : "border-rule-strong bg-sheet"}`}>{p.why}</p>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Open tasks" aside={<span className="num">{p.open}</span>}>
          <TaskTable rows={p.tasks} today={today} owner unit empty={<div className="p-3.5"><Empty title="No open tasks">Everything on this project is done, or nothing has been added yet.</Empty></div>} />
        </Panel>
        <Panel title="Who is carrying it" aside={<span className="num">{crew.length}</span>}>
          {crew.length === 0 ? (
            <p className="p-3.5 text-sm text-ink-2">No open task on this project has an owner.</p>
          ) : (
            <ul>
              {crew.map((c) => (
                <li key={c.id} className="border-b border-rule px-3.5 py-2 last:border-b-0">
                  <PersonLink id={c.id} name={c.name} sub={`${c.open} open · ${fmtHours(c.left)}h left${c.risky ? ` · ${c.risky} at risk` : ""}`} />
                  <span className="mt-1.5 block"><Meter value={c.left} total={Math.max(...crew.map((x) => x.left), 1)} height={5} /></span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
