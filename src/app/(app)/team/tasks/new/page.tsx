import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NewTaskForm } from "@/components/new-task-form";
import { TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, today as getToday } from "@/lib/dates";
import { projectScope, resolveUnit, scopeUnits } from "@/lib/scope";
import { unitOptions } from "@/lib/teamview";

export const metadata: Metadata = { title: "Assign work" };

export default async function NewTaskPage({ searchParams }: { searchParams: Promise<{ unit?: string }> }) {
  const me = await requireMe();
  if (!me.canManage) notFound();
  const scope = await resolveUnit(me, (await searchParams).unit);
  if (!scope) notFound();
  const units = await scopeUnits(me);
  const teams = units.filter((u) => u.type === "TEAM");
  const today = getToday();
  // Work belongs to a team. If the page was opened from a department, start on its first team.
  const start = scope.unit.type === "TEAM" ? scope.unit : (teams.find((t) => t.path.startsWith(scope.unit.path)) ?? teams[0]);
  if (!start) notFound();
  const [projects, skills] = await Promise.all([
    db.project.findMany({ where: { status: "ACTIVE", ...projectScope(me) }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.skill.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
  ]);

  return (
    <>
      <TitleBlock title="Assign work" sub="Describe the work. Loadline ranks who has the room and the skills, and shows what it does to their load line." />
      <NewTaskForm units={unitOptions(teams)} projects={projects} skills={skills} unitId={start.id} today={today} defaultDue={addDays(today, 7)} />
    </>
  );
}
