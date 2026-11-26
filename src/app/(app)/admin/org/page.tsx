import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/form";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { deleteUnit, saveUnit } from "@/lib/actions/admin";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { unitOptions } from "@/lib/teamview";
import { UNIT_LABEL, UNIT_TYPES } from "@/lib/types";

export const metadata: Metadata = { title: "Organization" };

const depthOf = (path: string) => path.split("/").filter(Boolean).length;

export default async function AdminOrgPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireRole("ADMIN");
  const sp = await searchParams;
  const [units, memberships, people] = await Promise.all([
    db.orgUnit.findMany({
      orderBy: { path: "asc" },
      select: {
        id: true, name: true, code: true, type: true, path: true, parentId: true, headId: true,
        head: { select: { name: true, active: true } },
        _count: { select: { children: true, tasks: true, projects: true, requests: true, residents: true, memberships: true } },
      },
    }),
    db.membership.findMany({ where: { user: { active: true } }, select: { userId: true, unit: { select: { path: true } } } }),
    db.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, title: true } }),
  ]);
  const editing = units.find((u) => u.id === sp.edit);
  const typed = (type: string) => units.filter((u) => u.type === type).length;
  /** People in a unit and everything beneath it, each counted once. */
  const peopleIn = (path: string) => new Set(memberships.filter((m) => m.unit.path.startsWith(path)).map((m) => m.userId)).size;
  // A unit cannot move under itself, so its own branch is left out of the parent list.
  const parents = unitOptions(units.filter((u) => !editing || !u.path.startsWith(editing.path)));

  return (
    <>
      <TitleBlock
        title="Organization"
        sub="One tree of units. Load, alerts and reports roll up along it, and each unit's head sees everything beneath them."
        stats={[
          { label: "Centres", value: typed("CENTRE") },
          { label: "Departments", value: typed("DEPARTMENT") },
          { label: "Teams", value: typed("TEAM") },
          { label: "Units without a head", value: units.filter((u) => !u.headId).length, hint: "Nobody is told about unowned work or overload in these units" },
        ]}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel title={editing ? "Edit unit" : "Add unit"} aside={editing && <Link href="/admin/org" className="text-ink">Add a unit instead</Link>}>
          <ActionForm key={editing?.id ?? "new"} action={saveUnit} resetOnOk={!editing} className="space-y-3 p-3.5">
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div>
              <label className="label" htmlFor="name">Name</label>
              <input id="name" name="name" required maxLength={80} defaultValue={editing?.name ?? ""} className="field" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label" htmlFor="code">Code, 2 to 12 characters</label>
                <input id="code" name="code" required minLength={2} maxLength={12} pattern="[A-Za-z0-9\-]{2,12}" defaultValue={editing?.code ?? ""} className="field num uppercase" aria-describedby="code-hint" autoComplete="off" />
              </div>
              <div>
                <label className="label" htmlFor="type">Type</label>
                <select id="type" name="type" className="field" defaultValue={editing?.type ?? (units.length ? "TEAM" : "ORG")}>
                  {UNIT_TYPES.map((t) => <option key={t} value={t}>{UNIT_LABEL[t]}</option>)}
                </select>
              </div>
            </div>
            <p id="code-hint" className="text-xs text-ink-3">Capital letters, digits and hyphens. Each code is used once. It is what a CSV import refers to.</p>
            <div>
              <label className="label" htmlFor="parentId">Sits under</label>
              <select id="parentId" name="parentId" className="field" defaultValue={editing ? (editing.parentId ?? "") : (units[0]?.id ?? "")}>
                <option value="">Nothing, it is the organization</option>
                {parents.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="headId">Head, optional</label>
              <select id="headId" name="headId" className="field" defaultValue={editing?.head?.active ? (editing.headId ?? "") : ""}>
                <option value="">No head</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.title ? `, ${p.title}` : ""}</option>)}
              </select>
            </div>
            <p className="text-xs text-ink-3">There is one organization at the top. Every other unit sits under a parent. Moving a unit takes its sub-units with it.</p>
            <Submit className="btn btn-plate">{editing ? "Save unit" : "Add unit"}</Submit>
          </ActionForm>
        </Panel>

        <Panel title="Unit tree" aside={<span className="num">{units.length} unit{units.length === 1 ? "" : "s"}</span>}>
          {units.length === 0 ? (
            <div className="p-3.5">
              <Empty title="No units yet">Add the organization itself first, then the centres, departments and teams under it.</Empty>
            </div>
          ) : (
            <ul>
              {units.map((u) => {
                const c = u._count;
                const n = peopleIn(u.path);
                const deletable = c.children + c.tasks + c.projects + c.requests + c.residents === 0;
                return (
                  <li
                    key={u.id}
                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-rule py-2 pr-3.5 last:border-b-0 ${editing?.id === u.id ? "bg-rail" : ""}`}
                    style={{ paddingLeft: `${0.875 + (depthOf(u.path) - 1) * 1.25}rem` }}
                  >
                    <span className="font-semibold">{u.name}</span>
                    <span className="tag">{UNIT_LABEL[u.type] ?? u.type}</span>
                    <span className="num text-sm text-ink-3">{u.code}</span>
                    {u.head ? (
                      <span className="text-sm text-ink-2">Head: {u.head.name}{!u.head.active && " (inactive)"}</span>
                    ) : (
                      <span className="tag tag-ink">No head</span>
                    )}
                    <span className="num text-sm text-ink-2">{n} {n === 1 ? "person" : "people"}</span>
                    {editing?.id === u.id && <span className="tag tag-solid">Editing</span>}
                    <span className="ml-auto flex flex-wrap items-start justify-end gap-2">
                      <Link href={`/admin/org?edit=${u.id}`} className="btn btn-sm" aria-label={`Edit ${u.name}`}>Edit</Link>
                      {deletable && (
                        <ActionForm action={deleteUnit} noteClassName="mt-1 max-w-[16rem]">
                          <input type="hidden" name="id" value={u.id} />
                          <Submit className="btn btn-sm">{c.memberships ? `Delete and end ${c.memberships} membership${c.memberships === 1 ? "" : "s"}` : "Delete"}</Submit>
                        </ActionForm>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
