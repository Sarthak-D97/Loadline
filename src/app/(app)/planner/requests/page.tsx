import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/form";
import { Empty, Panel, PersonLink, TitleBlock } from "@/components/ui";
import { decideRequest } from "@/lib/actions/team";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtHours, fmtRange, fromDay, toDay, today as getToday } from "@/lib/dates";
import { inWindow, totals } from "@/lib/engine";
import { buildLoad } from "@/lib/load";

export const metadata: Metadata = { title: "Requests" };

const OUTCOME: Record<string, [string, string]> = { FULFILLED: ["Fulfilled", "tag tag-solid"], DECLINED: ["Declined", "tag"], CANCELLED: ["Withdrawn", "tag"] };

const include = {
  unit: { select: { name: true, path: true } },
  requester: { select: { name: true } },
  skill: { select: { name: true } },
  proposedUser: { select: { id: true, name: true } },
} as const;

export default async function PlannerRequestsPage() {
  await requireRole("PLANNER", "ADMIN");
  const today = getToday();

  const [open, answered, fulfilled] = await Promise.all([
    db.resourceRequest.findMany({ where: { status: "OPEN" }, orderBy: { startDate: "asc" }, include }),
    db.resourceRequest.findMany({ where: { status: { not: "OPEN" } }, orderBy: { createdAt: "desc" }, take: 100, include }),
    // There is no decision date on a request, so the 30 days are counted from when it was asked.
    db.resourceRequest.count({ where: { status: "FULFILLED", createdAt: { gte: fromDay(addDays(today, -30)) } } }),
  ]);

  // One load bundle from today to the latest end date serves every open request.
  const horizon = open.reduce((max, r) => (toDay(r.endDate) > max ? toDay(r.endDate) : max), today);
  const pool = open.length
    ? await db.user.findMany({
        where: { active: true, memberships: { some: {} } },
        orderBy: { name: "asc" },
        select: { id: true, name: true, memberships: { select: { unit: { select: { name: true, path: true } } } }, skills: { select: { skillId: true, level: true } } },
      })
    : [];
  const b = pool.length ? await buildLoad(pool.map((p) => p.id), today, horizon) : null;

  /** Up to five people from outside the requesting unit, most free hours inside the request's remaining dates first. */
  const suggest = (r: (typeof open)[number]) => {
    const from = toDay(r.startDate) > today ? toDay(r.startDate) : today;
    return pool
      .filter((p) => p.id !== r.requesterId && !p.memberships.some((m) => m.unit.path.startsWith(r.unit.path)))
      .map((p) => ({
        id: p.id,
        name: p.name,
        teams: p.memberships.map((m) => m.unit.name).join(", "),
        level: p.skills.find((s) => s.skillId === r.skillId)?.level ?? 0,
        free: totals(inWindow(b?.loads.get(p.id) ?? [], from, toDay(r.endDate))).free,
      }))
      .filter((c) => c.free > 0.05 && (!r.skillId || c.level >= 3))
      .sort((a, z) => z.free - a.free || z.level - a.level)
      .slice(0, 5);
  };

  return (
    <>
      <TitleBlock
        title="Requests"
        sub="Team leads asking for a person or a skill from outside their unit. Lending someone makes them a candidate for that unit's work until the end date."
        stats={[
          { label: "Open", value: open.length },
          { label: "Fulfilled, 30 days", value: fulfilled, hint: "Fulfilled requests that were asked in the last 30 days" },
          { label: "Hours asked, open", value: `${fmtHours(open.reduce((s, r) => s + r.hours, 0))}h` },
        ]}
      />

      <div className="space-y-4">
        <Panel title="Waiting for an answer" aside={<span className="num">{open.length}</span>}>
          {open.length === 0 ? (
            <div className="p-3.5">
              <Empty title="No requests are waiting">When a team lead asks for a person or a skill under Team, Requests, it appears here with the people who could be lent.</Empty>
            </div>
          ) : (
            <ul className="decisions">
              {open.map((r) => {
                const start = toDay(r.startDate);
                const end = toDay(r.endDate);
                const people = suggest(r);
                return (
                  <li key={r.id} className="border-b border-rule-strong px-3.5 py-3 last:border-b-0">
                    <p className="font-semibold">{r.unit.name} is asking for {r.skill?.name ?? "a person"}</p>
                    <p className="mt-0.5 text-sm text-ink-2">
                      <span className="num">{fmtHours(r.hours)}h · {fmtRange(start, end)}</span> · asked by {r.requester.name}
                    </p>
                    {r.note && <p className="mt-1 text-sm text-ink-2">{r.note}</p>}

                    {people.length > 0 ? (
                      <div className="mt-2.5 overflow-x-auto">
                        <table className="table min-w-[26rem]">
                          <thead>
                            <tr>
                              <th>Could be lent</th>
                              {r.skill && <th>{r.skill.name}</th>}
                              <th className="r">Free in these dates</th>
                            </tr>
                          </thead>
                          <tbody>
                            {people.map((c) => (
                              <tr key={c.id}>
                                <td><PersonLink id={c.id} name={c.name} sub={c.teams} /></td>
                                {r.skill && <td className="num whitespace-nowrap">{c.level}/5</td>}
                                <td className="num r">{fmtHours(c.free)}h</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-ink-2">
                        {end < today
                          ? "These dates have passed. Decline it so the requester can ask again with new dates."
                          : `Nobody outside ${r.unit.name}${r.skill ? ` with ${r.skill.name} at level 3 or above` : ""} has free hours in these dates. Decline it with a reason, or leave it open until capacity frees up.`}
                      </p>
                    )}

                    <ActionForm action={decideRequest} className="mt-3">
                      <input type="hidden" name="requestId" value={r.id} />
                      <div className="flex flex-wrap gap-2">
                        {people.length > 0 && (
                          <div className="w-full md:w-60">
                            <label className="label" htmlFor={`who-${r.id}`}>Person to lend</label>
                            <select id={`who-${r.id}`} name="proposedUserId" className="field" defaultValue={people[0].id}>
                              {people.map((c) => <option key={c.id} value={c.id}>{c.name}, {fmtHours(c.free)}h free</option>)}
                            </select>
                          </div>
                        )}
                        <div className="min-w-0 flex-1 basis-64">
                          <label className="label" htmlFor={`note-${r.id}`}>Note to {r.requester.name} (needed to decline)</label>
                          {/* A textarea, so Enter starts a new line and never lends someone by accident. */}
                          <textarea id={`note-${r.id}`} name="note" rows={2} maxLength={500} className="field" />
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {people.length > 0 && <Submit className="btn btn-plate" name="decision" value="fulfil">Lend this person</Submit>}
                        <Submit name="decision" value="decline">Decline</Submit>
                      </div>
                    </ActionForm>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Answered" aside={<span className="num">{answered.length}{answered.length === 100 ? "+" : ""}</span>}>
          {answered.length === 0 ? (
            <div className="p-3.5">
              <Empty title="Nothing answered yet">Requests you fulfil or decline, and ones the requester withdraws, are kept here.</Empty>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table min-w-[48rem]">
                <thead><tr><th>Unit</th><th>Skill</th><th className="r">Hours</th><th>Dates</th><th>Outcome</th><th>Lent</th><th>Note</th></tr></thead>
                <tbody>
                  {answered.map((r) => {
                    const [label, cls] = OUTCOME[r.status] ?? [r.status, "tag"];
                    return (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap font-semibold">{r.unit.name}</td>
                        <td className="whitespace-nowrap">{r.skill?.name ?? "Any"}</td>
                        <td className="num r">{fmtHours(r.hours)}h</td>
                        <td className="num whitespace-nowrap">{fmtRange(toDay(r.startDate), toDay(r.endDate))}</td>
                        <td><span className={cls}>{label}</span></td>
                        <td className="whitespace-nowrap">
                          {r.proposedUser ? (
                            <Link href={`/people/${r.proposedUser.id}`} className="text-ink no-underline hover:underline">{r.proposedUser.name}</Link>
                          ) : (
                            <span className="text-ink-3">Nobody</span>
                          )}
                        </td>
                        <td className="text-ink-2">{r.decisionNote || r.note}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
