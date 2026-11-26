import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { deleteSkill, saveSkill } from "@/lib/actions/admin";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { OPEN_STATUSES } from "@/lib/types";

export const metadata: Metadata = { title: "Skills list" };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function AdminSkillsPage() {
  await requireRole("ADMIN");
  const [skills, open] = await Promise.all([
    db.skill.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }], select: { id: true, name: true, category: true, _count: { select: { users: true, tasks: true } } } }),
    db.taskSkill.groupBy({ by: ["skillId"], where: { task: { status: { in: OPEN_STATUSES } } }, _count: true }),
  ]);
  const openBy = new Map(open.map((o) => [o.skillId, o._count]));
  const categories = [...new Set(skills.map((s) => s.category))];

  return (
    <>
      <TitleBlock
        title="Skills list"
        sub="The skills a task can ask for and a person can hold. Assignment recommendations match one against the other."
        stats={[
          { label: "Skills", value: skills.length },
          { label: "Categories", value: categories.length },
          { label: "Skills nobody holds", value: skills.filter((s) => s._count.users === 0).length, hint: "A task that needs one of these has no matching person" },
        ]}
      />
      <datalist id="skill-categories">
        {categories.map((c) => <option key={c} value={c} />)}
      </datalist>

      <div className="grid items-start gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <Panel title="Add skill">
          <ActionForm action={saveSkill} resetOnOk className="space-y-3 p-3.5">
            <div>
              <label className="label" htmlFor="name">Name, used once</label>
              <input id="name" name="name" required maxLength={60} className="field" placeholder="Video editing" />
            </div>
            <div>
              <label className="label" htmlFor="category">Category</label>
              <input id="category" name="category" required maxLength={40} list="skill-categories" className="field" placeholder="Pick one or type a new one" />
            </div>
            <Submit className="btn btn-plate">Add skill</Submit>
          </ActionForm>
        </Panel>

        <Panel title="Skills by category" aside="People set their levels under People">
          {skills.length === 0 ? (
            <div className="p-3.5">
              <Empty title="No skills yet">Add the skills your work asks for. They then appear on each person&rsquo;s page and on the task form.</Empty>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table min-w-[66rem]">
                <thead>
                  <tr><th>Skill</th><th className="r">People who hold it</th><th className="r">Open tasks that need it</th><th>Rename or move to another category</th><th>Delete</th></tr>
                </thead>
                {categories.map((c) => (
                  <tbody key={c}>
                    <tr><th colSpan={5} scope="rowgroup" className="bg-rail text-ink">{c}</th></tr>
                    {skills.filter((s) => s.category === c).map((s) => (
                      <tr key={s.id}>
                        <td className="whitespace-nowrap font-semibold">{s.name}</td>
                        <td className="r num">{s._count.users}</td>
                        <td className="r num">{openBy.get(s.id) ?? 0}</td>
                        <td>
                          <ActionForm action={saveSkill} className="flex flex-wrap items-center gap-1.5" noteClassName="basis-full">
                            <input type="hidden" name="id" value={s.id} />
                            <label className="sr-only" htmlFor={`name-${s.id}`}>Name of {s.name}</label>
                            <input id={`name-${s.id}`} name="name" required maxLength={60} defaultValue={s.name} className="field w-44" />
                            <label className="sr-only" htmlFor={`category-${s.id}`}>Category of {s.name}</label>
                            <input id={`category-${s.id}`} name="category" required maxLength={40} list="skill-categories" defaultValue={s.category} className="field w-36" />
                            <Submit className="btn btn-sm">Save</Submit>
                          </ActionForm>
                        </td>
                        <td>
                          <ActionForm action={deleteSkill} className="flex flex-wrap items-center gap-2" noteClassName="basis-full">
                            <input type="hidden" name="id" value={s.id} />
                            <label className="flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-2">
                              <input type="checkbox" name="confirm" /> Yes, remove it from {count(s._count.users, "person", "people")} and {count(s._count.tasks, "task", "tasks")}
                            </label>
                            <Submit className="btn btn-sm">Delete</Submit>
                          </ActionForm>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
