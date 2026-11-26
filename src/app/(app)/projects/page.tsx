import type { Metadata } from "next";
import Link from "next/link";
import { Due } from "@/components/task-table";
import { Empty, Meter, Panel, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { fmtHours, today as getToday } from "@/lib/dates";
import { HEALTH_LABEL, HEALTH_TAG, projectViews, type Health } from "@/lib/projects";
import { projectScope } from "@/lib/scope";

export const metadata: Metadata = { title: "Projects" };

const RANK: Record<Health, number> = { AT_RISK: 0, WATCH: 1, ON_TRACK: 2, DONE: 3 };

export default async function ProjectsPage() {
  const me = await requireMe();
  const today = getToday();
  const projects = (await projectViews({ status: { not: "DONE" }, ...projectScope(me) })).sort((a, b) => RANK[a.health] - RANK[b.health] || (a.due ?? "9").localeCompare(b.due ?? "9"));
  const count = (h: Health) => projects.filter((p) => p.health === h).length;

  return (
    <>
      <TitleBlock
        title="Projects"
        sub="Health is rolled up from each project's tasks and their owners' capacity"
        stats={[
          { label: "Active", value: projects.length },
          { label: "At risk", value: count("AT_RISK"), tone: count("AT_RISK") ? "over" : undefined },
          { label: "Watch", value: count("WATCH") },
          { label: "On track", value: count("ON_TRACK") },
        ]}
      />
      {projects.length === 0 ? (
        <Empty title="No projects in your scope">Projects group tasks toward one outcome. Tasks are attached to a project when they are created.</Empty>
      ) : (
        <Panel title="Active projects" aside={<span className="num">{projects.length}</span>}>
          <div className="overflow-x-auto">
            <table className="table min-w-[54rem]">
              <thead>
                <tr><th>Project</th><th>Health</th><th>Due</th><th className="r">Open</th><th className="r">At risk</th><th className="r">No owner</th><th className="w-[13rem]">Tasks done</th><th className="r">Hours</th></tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td className="max-w-[20rem]">
                      <Link href={`/projects/${p.id}`} className="block truncate font-semibold text-ink no-underline hover:underline">{p.name}</Link>
                      <span className="text-xs text-ink-3">{p.unit}{p.owner && <> · {p.owner.name}</>}</span>
                    </td>
                    <td><span className={HEALTH_TAG[p.health]} title={p.why}>{HEALTH_LABEL[p.health]}</span></td>
                    <td><Due due={p.due} today={today} /></td>
                    <td className="num r">{p.open}</td>
                    <td className={`num r ${p.risky ? "font-semibold text-redline-ink" : ""}`}>{p.risky}</td>
                    <td className={`num r ${p.unowned ? "font-semibold" : ""}`}>{p.unowned}</td>
                    <td>
                      <span className="num block text-xs text-ink-2">{p.done} of {p.done + p.open}</span>
                      <span className="mt-1 block"><Meter value={p.done} total={p.done + p.open} /></span>
                    </td>
                    <td className="num r whitespace-nowrap">{fmtHours(Math.round(p.logged))} of {fmtHours(Math.round(p.estimate))}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </>
  );
}
