import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ActionForm, Submit } from "@/components/form";
import { ParamSelect } from "@/components/pickers";
import { Empty, Panel, PersonLink, TitleBlock } from "@/components/ui";
import { importPeople, saveUser } from "@/lib/actions/admin";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtHours } from "@/lib/dates";
import { parseWorkHours } from "@/lib/engine";
import { scopeUnits } from "@/lib/scope";
import { unitOptions } from "@/lib/teamview";
import { ROLE_LABEL, ROLES } from "@/lib/types";

export const metadata: Metadata = { title: "People" };

const PER_PAGE = 50;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const COLUMNS = "name, email, role, centre_code, team_code, share, weekly_hours, title, manager_email";

export default async function AdminPeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; unit?: string; role?: string; show?: string; page?: string }> }) {
  const me = await requireRole("ADMIN");
  const sp = await searchParams;
  const inactive = sp.show === "inactive";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const units = await scopeUnits(me);
  const unit = units.find((u) => u.id === sp.unit);
  const role = (ROLES as readonly string[]).includes(sp.role ?? "") ? sp.role : undefined;
  const where: Prisma.UserWhereInput = {
    active: !inactive,
    ...(sp.q ? { OR: [{ name: { contains: sp.q } }, { email: { contains: sp.q } }] } : {}),
    ...(sp.unit === "none" ? { memberships: { none: {} } } : unit ? { memberships: { some: { unit: { path: { startsWith: unit.path } } } } } : {}),
    ...(role ? { role } : {}),
  };

  const [rows, total, active, admins, teamsPer, noTeam, managers] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: {
        id: true, name: true, email: true, role: true, title: true, workHours: true, active: true,
        centre: { select: { name: true } },
        memberships: { select: { share: true, unit: { select: { id: true, name: true } } }, orderBy: { share: "desc" } },
      },
    }),
    db.user.count({ where }),
    db.user.count({ where: { active: true } }),
    db.user.count({ where: { active: true, role: "ADMIN" } }),
    db.membership.groupBy({ by: ["userId"], where: { user: { active: true } }, _count: true }),
    db.user.count({ where: { active: true, memberships: { none: {} } } }),
    db.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const centres = units.filter((u) => u.type === "CENTRE");
  const team = units.find((u) => u.type === "TEAM");
  const href = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...extra })) if (v) p.set(k, v);
    return `/admin/people?${p}`;
  };

  return (
    <>
      <TitleBlock
        title="People"
        sub="Everyone in the organization: their role, working hours and the share of their time each team gets."
        stats={[
          { label: "Active people", value: active },
          { label: "Admins", value: admins },
          { label: "In more than one team", value: teamsPer.filter((t) => t._count > 1).length },
          { label: "In no team", value: noTeam, hint: "Their capacity is not counted anywhere until they join a team" },
        ]}
      >
        <a href="#add" className="btn btn-plate self-end"><Plus size={15} strokeWidth={1.75} aria-hidden />Add person</a>
      </TitleBlock>

      <Panel title={inactive ? "Inactive people" : "Directory"} aside={<span className="num">{total} {total === 1 ? "person" : "people"}</span>}>
        <div className="flex flex-wrap items-end gap-3 border-b border-rule-strong px-3.5 py-2.5">
          <form className="flex items-end gap-1">
            {Object.entries(sp).filter(([k, v]) => k !== "q" && k !== "page" && v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <label className="inline-flex flex-col gap-0.5">
              <span className="tb-label">Search</span>
              <input name="q" defaultValue={sp.q ?? ""} className="field w-44" placeholder="Name or email" />
            </label>
            <button type="submit" className="btn">Search</button>
          </form>
          <ParamSelect name="unit" label="Unit" value={sp.unit === "none" ? "none" : (unit?.id ?? "")} clear={["page"]} options={[{ value: "", label: "All units" }, { value: "none", label: "In no team" }, ...unitOptions(units)]} />
          <ParamSelect name="role" label="Role" value={role ?? ""} clear={["page"]} options={[{ value: "", label: "Any role" }, ...ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))]} />
          <Link href={href({ show: inactive ? "" : "inactive", page: "" })} className="btn">{inactive ? "Show active people" : "Show inactive people"}</Link>
        </div>

        {rows.length === 0 ? (
          <div className="p-3.5">
            <Empty title={inactive ? "No inactive people match" : "No people match these filters"} action={<Link href="/admin/people" className="btn">Clear filters</Link>}>
              Change the search, unit or role, or clear them to see everyone. New people arrive through Add person or a CSV import, both below.
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[60rem]">
              <thead>
                <tr><th>Person</th><th>Role</th><th>Title</th><th>Centre</th><th>Teams and shares</th><th className="r">Weekly hours</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td className="max-w-[16rem]"><PersonLink id={u.id} name={u.name} sub={u.email} /></td>
                    <td className="whitespace-nowrap">{ROLE_LABEL[u.role] ?? u.role}</td>
                    <td className="text-ink-2">{u.title}</td>
                    <td className="whitespace-nowrap">{u.centre?.name ?? <span className="text-ink-3">None</span>}</td>
                    <td>
                      {u.memberships.length === 0 ? (
                        <span className="tag tag-ink">No team</span>
                      ) : (
                        u.memberships.map((m, i) => (
                          <span key={m.unit.id} className="whitespace-nowrap">{i > 0 && ", "}{m.unit.name} <span className="num text-ink-3">{m.share}%</span></span>
                        ))
                      )}
                    </td>
                    <td className="r num">{fmtHours(parseWorkHours(u.workHours).reduce((s, h) => s + h, 0))}h</td>
                    <td>{u.active ? "Active" : <span className="tag">Inactive</span>}</td>
                    <td className="r"><Link href={`/admin/people/${u.id}`} className="btn btn-sm" aria-label={`Edit ${u.name}`}>Edit</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm">
            <span className="num text-ink-2">Page {Math.min(page, pages)} of {pages}</span>
            <span className="flex gap-1">
              {page > 1 ? <Link href={href({ page: String(Math.min(page, pages + 1) - 1) })} className="btn btn-sm">Previous</Link> : <span className="btn btn-sm" aria-disabled="true">Previous</span>}
              {page < pages ? <Link href={href({ page: String(page + 1) })} className="btn btn-sm">Next</Link> : <span className="btn btn-sm" aria-disabled="true">Next</span>}
            </span>
          </div>
        )}
      </Panel>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
        <div id="add" className="scroll-mt-4">
          <Panel title="Add person">
            <ActionForm action={saveUser} resetOnOk className="space-y-3 p-3.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="name">Name</label>
                  <input id="name" name="name" required maxLength={120} className="field" autoComplete="off" />
                </div>
                <div>
                  <label className="label" htmlFor="email">Email, used to sign in</label>
                  <input id="email" name="email" type="email" required maxLength={200} className="field" autoComplete="off" />
                </div>
                <div>
                  <label className="label" htmlFor="title">Title, optional</label>
                  <input id="title" name="title" maxLength={120} className="field" />
                </div>
                <div>
                  <label className="label" htmlFor="role">Role</label>
                  <select id="role" name="role" className="field" defaultValue="EMPLOYEE">
                    {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="centreId">Home centre, decides their holidays</label>
                  <select id="centreId" name="centreId" className="field" defaultValue="">
                    <option value="">No home centre</option>
                    {centres.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="managerId">Manager, approves leave and timesheets</label>
                  <select id="managerId" name="managerId" className="field" defaultValue="">
                    <option value="">No manager</option>
                    {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
              </div>
              <fieldset>
                <legend className="label">Working hours each day, 0 to 16</legend>
                <div className="grid max-w-md grid-cols-7 gap-1">
                  {DAYS.map((d, i) => (
                    <div key={d}>
                      <label className="label text-center" htmlFor={`h${i}`}>{d}</label>
                      <input id={`h${i}`} name={`h${i}`} type="number" required min="0" max="16" step="0.5" defaultValue={i < 5 ? 8 : 0} className="field num px-1 text-center" />
                    </div>
                  ))}
                </div>
              </fieldset>
              <div>
                <label className="label" htmlFor="add-password">Initial password, at least 10 characters</label>
                <input id="add-password" name="password" type="password" required minLength={10} className="field max-w-xs" autoComplete="new-password" />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="active" defaultChecked /> Active: can sign in and be given work
              </label>
              <Submit>Add person</Submit>
            </ActionForm>
          </Panel>
        </div>

        <Panel title="Import from CSV">
          <ActionForm action={importPeople} className="space-y-3 p-3.5">
            <p className="text-sm text-ink-2">
              The first line is the header row. Columns, in any order: <span className="font-semibold text-ink">{COLUMNS}</span>. Only name and email are required.
              Role defaults to EMPLOYEE, share to 100 and weekly hours to 40, spread evenly over Monday to Friday. Codes are the unit codes shown under Organization.
              Roles are {ROLES.join(", ")}.
            </p>
            <pre className="num overflow-x-auto border border-rule bg-ground p-2 text-xs leading-5">
              {`name,email,role,centre_code,team_code,share,weekly_hours,title,manager_email\n"Rao, Meera",meera.rao@example.org,EMPLOYEE,${centres[0]?.code ?? "CENTRE"},${team?.code ?? "TEAM"},100,40,Coordinator,${me.email}`}
            </pre>
            <p className="text-sm text-ink-2">
              Every row is checked before anything is saved. One problem stops the whole import and is listed with its line number. An email that already exists counts as a problem. Up to 2,000 people and 1 MB at a time.
            </p>
            <div>
              <label className="label" htmlFor="csv">Paste the rows</label>
              <textarea id="csv" name="csv" rows={6} className="field num" spellCheck={false} placeholder="name,email,role,..." />
            </div>
            <div>
              <label className="label" htmlFor="file">Or choose a .csv file</label>
              <input id="file" name="file" type="file" accept=".csv,text/csv" className="field h-auto py-1" />
            </div>
            <div>
              <label className="label" htmlFor="import-password">Initial password for everyone imported, at least 10 characters</label>
              <input id="import-password" name="password" type="password" required minLength={10} className="field max-w-xs" autoComplete="new-password" />
            </div>
            <Submit>Import people</Submit>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
