import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/form";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { cancelRequest, createRequest } from "@/lib/actions/team";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtHours, fmtRange, mondayOf, toDay, today as getToday } from "@/lib/dates";
import { scopeUnits, unitScope } from "@/lib/scope";
import { unitOptions } from "@/lib/teamview";

export const metadata: Metadata = { title: "Requests" };

const STATUS: Record<string, [string, string]> = { OPEN: ["With the planners", "tag tag-watch"], FULFILLED: ["Lent", "tag tag-solid"], DECLINED: ["Declined", "tag tag-ink"], CANCELLED: ["Withdrawn", "tag"] };

export default async function TeamRequestsPage() {
  const me = await requireMe();
  if (!me.canManage || !me.heads.length) notFound();
  const today = getToday();
  const nextMon = addDays(mondayOf(today), 7);
  const [units, skills, requests] = await Promise.all([
    scopeUnits(me),
    db.skill.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.resourceRequest.findMany({
      where: { OR: [{ requesterId: me.id }, { unit: unitScope(me) }] },
      orderBy: { createdAt: "desc" },
      take: 60,
      include: { unit: { select: { name: true } }, skill: { select: { name: true } }, proposedUser: { select: { id: true, name: true } }, requester: { select: { name: true } } },
    }),
  ]);
  const open = requests.filter((r) => r.status === "OPEN");

  return (
    <>
      <TitleBlock
        title="Requests"
        sub="Borrow a person or a skill from another team. The resource planners answer."
        stats={[
          { label: "Open", value: open.length },
          { label: "Hours asked for", value: `${fmtHours(open.reduce((s, r) => s + r.hours, 0))}h` },
          { label: "On loan to you", value: requests.filter((r) => r.status === "FULFILLED" && toDay(r.endDate) >= today).length },
        ]}
      />
      <div className="grid items-start gap-4 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel title="Ask for someone">
          <ActionForm action={createRequest} resetOnOk className="space-y-3 p-3.5">
            <div>
              <label className="label" htmlFor="unitId">For</label>
              <select id="unitId" name="unitId" className="field">
                {unitOptions(units).map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="skillId">Skill needed</label>
              <select id="skillId" name="skillId" className="field" defaultValue="">
                <option value="">Any, I need hands</option>
                {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="label" htmlFor="hours">Hours</label>
                <input id="hours" name="hours" type="number" min="1" max="400" step="1" required className="field num" placeholder="20" />
              </div>
              <div>
                <label className="label" htmlFor="start">From</label>
                <input id="start" name="start" type="date" required min={today} defaultValue={nextMon} className="field num" />
              </div>
              <div>
                <label className="label" htmlFor="end">To</label>
                <input id="end" name="end" type="date" required min={today} defaultValue={addDays(nextMon, 4)} className="field num" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="note">What it is for</label>
              <textarea id="note" name="note" maxLength={500} className="field" placeholder="The work, and why your own team cannot cover it" />
            </div>
            <Submit className="btn btn-plate">Send to the planners</Submit>
          </ActionForm>
        </Panel>

        <Panel title="Your requests" aside={<span className="num">{requests.length}</span>}>
          {requests.length === 0 ? (
            <div className="p-3.5"><Empty title="You have not asked for anyone yet">When your team has no room or lacks a skill, ask here. A fulfilled request makes that person a candidate when you assign work.</Empty></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table min-w-[44rem]">
                <thead><tr><th>For</th><th>Skill</th><th className="r">Hours</th><th>Dates</th><th>Status</th><th>Answer</th><th /></tr></thead>
                <tbody>
                  {requests.map((r) => {
                    const [label, cls] = STATUS[r.status];
                    return (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap font-semibold">{r.unit.name}<span className="block text-xs font-normal text-ink-3">{r.requester.name}</span></td>
                        <td className="whitespace-nowrap">{r.skill?.name ?? "Any"}</td>
                        <td className="num r">{fmtHours(r.hours)}h</td>
                        <td className="num whitespace-nowrap">{fmtRange(toDay(r.startDate), toDay(r.endDate))}</td>
                        <td><span className={cls}>{label}</span></td>
                        <td className="text-ink-2">{r.proposedUser && <span className="font-semibold text-ink">{r.proposedUser.name}. </span>}{r.decisionNote ?? (r.status === "OPEN" ? r.note : "")}</td>
                        <td className="text-right">
                          {r.status === "OPEN" && r.requesterId === me.id && (
                            <ActionForm action={cancelRequest} noteClassName="mt-1">
                              <input type="hidden" name="requestId" value={r.id} />
                              <Submit className="btn btn-sm">Withdraw</Submit>
                            </ActionForm>
                          )}
                        </td>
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
