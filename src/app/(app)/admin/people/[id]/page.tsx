import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/form";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { saveUser, setMembership, setUserSkill } from "@/lib/actions/admin";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtHours } from "@/lib/dates";
import { parseWorkHours } from "@/lib/engine";
import { scopeUnits } from "@/lib/scope";
import { unitOptions } from "@/lib/teamview";
import { ROLE_LABEL, ROLES, UNIT_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Edit person" };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function AdminPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("ADMIN");
  const { id } = await params;
  const [u, units, skills, managers] = await Promise.all([
    db.user.findUnique({
      where: { id },
      select: {
        id: true, name: true, email: true, title: true, role: true, centreId: true, managerId: true, workHours: true, active: true,
        memberships: { select: { share: true, unit: { select: { id: true, name: true, type: true } } }, orderBy: { unit: { path: "asc" } } },
        skills: { select: { skillId: true, level: true } },
      },
    }),
    scopeUnits(me),
    db.skill.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    // Their current manager stays in the list even when inactive, so saving the form does not drop them.
    db.user.findMany({ where: { NOT: { id }, OR: [{ active: true }, { reports: { some: { id } } }] }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!u) notFound();

  const hours = parseWorkHours(u.workHours);
  const total = u.memberships.reduce((s, m) => s + m.share, 0);
  const room = 100 - total;
  const level = new Map(u.skills.map((s) => [s.skillId, s.level]));
  const categories = [...new Set(skills.map((s) => s.category))];
  const centres = units.filter((c) => c.type === "CENTRE");
  const joinable = unitOptions(units.filter((x) => !u.memberships.some((m) => m.unit.id === x.id)));

  return (
    <>
      <TitleBlock
        title={u.name}
        sub={`${ROLE_LABEL[u.role] ?? u.role} · ${u.email}${u.active ? "" : " · inactive"}`}
        stats={[
          { label: "Weekly hours", value: `${fmtHours(hours.reduce((s, h) => s + h, 0))}h` },
          { label: "Shared out to teams", value: `${total}%`, tone: total > 100 ? "over" : undefined, hint: "The shares across all their teams. It cannot go above 100%." },
          { label: "Skills", value: u.skills.length },
        ]}
      >
        <Link href="/admin/people" className="btn self-end"><ChevronLeft size={15} strokeWidth={1.75} aria-hidden />People</Link>
      </TitleBlock>

      <div className="grid items-start gap-4 xl:grid-cols-[26rem_minmax(0,1fr)]">
        <Panel title="Profile">
          <ActionForm action={saveUser} className="space-y-3 p-3.5">
            <input type="hidden" name="id" value={u.id} />
            <div>
              <label className="label" htmlFor="name">Name</label>
              <input id="name" name="name" required maxLength={120} defaultValue={u.name} className="field" autoComplete="off" />
            </div>
            <div>
              <label className="label" htmlFor="email">Email, used to sign in</label>
              <input id="email" name="email" type="email" required maxLength={200} defaultValue={u.email} className="field" autoComplete="off" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label" htmlFor="title">Title, optional</label>
                <input id="title" name="title" maxLength={120} defaultValue={u.title} className="field" />
              </div>
              <div>
                <label className="label" htmlFor="role">Role</label>
                <select id="role" name="role" className="field" defaultValue={u.role}>
                  {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="centreId">Home centre, decides their holidays</label>
              <select id="centreId" name="centreId" className="field" defaultValue={u.centreId ?? ""}>
                <option value="">No home centre</option>
                {centres.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="managerId">Manager, approves leave and timesheets</label>
              <select id="managerId" name="managerId" className="field" defaultValue={u.managerId ?? ""}>
                <option value="">No manager</option>
                {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <fieldset>
              <legend className="label">Working hours each day, 0 to 16</legend>
              <div className="grid grid-cols-7 gap-1">
                {DAYS.map((d, i) => (
                  <div key={d}>
                    <label className="label text-center" htmlFor={`h${i}`}>{d}</label>
                    <input id={`h${i}`} name={`h${i}`} type="number" required min="0" max="16" step="0.5" defaultValue={hours[i]} className="field num px-1 text-center" />
                  </div>
                ))}
              </div>
            </fieldset>
            <div>
              <label className="label" htmlFor="password">Set a new password, optional, at least 10 characters</label>
              <input id="password" name="password" type="password" minLength={10} className="field" autoComplete="new-password" placeholder="Leave empty to keep the current one" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="active" defaultChecked={u.active} /> Active: can sign in and be given work
            </label>
            <Submit className="btn btn-plate">Save profile</Submit>
          </ActionForm>
        </Panel>

        <div className="min-w-0 space-y-4">
          <Panel title="Teams" aside={<span className="num">Total {total}% of 100%</span>}>
            {u.memberships.length === 0 ? (
              <div className="p-3.5">
                <Empty title="Not in any team yet">Add them to a team below. Until then their capacity is not counted anywhere and nobody is told when they are over the line.</Empty>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table min-w-[28rem]">
                  <thead><tr><th>Unit</th><th>Share of their time, 0 removes them</th></tr></thead>
                  <tbody>
                    {u.memberships.map((m) => (
                      <tr key={m.unit.id}>
                        <td><span className="font-semibold">{m.unit.name}</span> <span className="tag ml-1">{UNIT_LABEL[m.unit.type] ?? m.unit.type}</span></td>
                        <td>
                          <ActionForm action={setMembership} className="flex flex-wrap items-center gap-2" noteClassName="basis-full">
                            <input type="hidden" name="userId" value={u.id} />
                            <input type="hidden" name="unitId" value={m.unit.id} />
                            <label className="sr-only" htmlFor={`share-${m.unit.id}`}>Share in {m.unit.name}, percent</label>
                            <input id={`share-${m.unit.id}`} name="share" type="number" required min="0" max="100" step="1" defaultValue={m.share} className="field num w-20" />
                            <span className="text-sm text-ink-2">%</span>
                            <Submit className="btn btn-sm">Save</Submit>
                          </ActionForm>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {room <= 0 ? (
              <p className="border-t border-rule-strong p-3.5 text-sm text-ink-2">All of their time is shared out. Lower a share above before adding them to another unit.</p>
            ) : (
              <ActionForm action={setMembership} resetOnOk className="flex flex-wrap items-end gap-2 border-t border-rule-strong p-3.5" noteClassName="basis-full">
                <input type="hidden" name="userId" value={u.id} />
                <div className="min-w-[12rem] flex-1">
                  <label className="label" htmlFor="unitId">Add to a unit</label>
                  <select id="unitId" name="unitId" className="field" required defaultValue="">
                    <option value="" disabled>Pick a unit</option>
                    {joinable.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="share">Share, 1 to {room}%</label>
                  <input id="share" name="share" type="number" required min="1" max={room} step="1" defaultValue={room} className="field num w-24" />
                </div>
                <Submit>Add to team</Submit>
              </ActionForm>
            )}
          </Panel>

          <Panel title="Skills" aside="1 is basic, 5 is expert">
            {skills.length === 0 ? (
              <div className="p-3.5">
                <Empty title="The skills list is empty" action={<Link href="/admin/skills" className="btn">Open the skills list</Link>}>Add skills there first. They then appear here so you can set this person&rsquo;s level in each.</Empty>
              </div>
            ) : (
              categories.map((c) => (
                <div key={c} className="border-b border-rule px-3.5 py-3 last:border-b-0">
                  <h3 className="text-xs font-semibold text-ink-3">{c}</h3>
                  <ul className="mt-2 grid gap-x-6 gap-y-2 md:grid-cols-2">
                    {skills.filter((s) => s.category === c).map((s) => (
                      <li key={s.id}>
                        <ActionForm action={setUserSkill} className="flex flex-wrap items-center gap-2" noteClassName="basis-full">
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="skillId" value={s.id} />
                          <label className="label mb-0 min-w-0 flex-1 truncate text-sm text-ink" htmlFor={`skill-${s.id}`}>{s.name}</label>
                          <select id={`skill-${s.id}`} name="level" defaultValue={level.get(s.id) ?? 0} className="field num w-20">
                            <option value="0">None</option>
                            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                          <Submit className="btn btn-sm">Save</Submit>
                        </ActionForm>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
