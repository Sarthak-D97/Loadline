import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { cancelLeave, requestLeave } from "@/lib/actions/leave";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, diffDays, fmtRange, fmtShort, fmtWeekday, fromDay, toDay, today as getToday } from "@/lib/dates";
import { LEAVE_LABEL, LEAVE_TYPES } from "@/lib/types";

export const metadata: Metadata = { title: "Leave" };

const STATUS: Record<string, [string, string]> = { PENDING: ["Waiting for approval", "tag tag-watch"], APPROVED: ["Approved", "tag tag-solid"], REJECTED: ["Declined", "tag tag-ink"], CANCELLED: ["Cancelled", "tag"] };

export default async function LeavePage() {
  const me = await requireMe();
  const today = getToday();
  const [leaves, holidays, manager] = await Promise.all([
    db.leave.findMany({ where: { userId: me.id }, orderBy: { startDate: "desc" }, take: 40, include: { approver: { select: { name: true } } } }),
    db.holiday.findMany({ where: { date: { gte: fromDay(today), lte: fromDay(addDays(today, 120)) }, OR: [{ centreId: null }, { centreId: me.centreId ?? "-" }] }, orderBy: { date: "asc" } }),
    me.managerId ? db.user.findUnique({ where: { id: me.managerId }, select: { name: true } }) : null,
  ]);
  const upcoming = leaves.filter((l) => l.status === "APPROVED" && toDay(l.endDate) >= today);
  const daysAhead = upcoming.reduce((s, l) => s + (l.halfDay ? 0.5 : diffDays(toDay(l.startDate), toDay(l.endDate)) + 1), 0);

  return (
    <>
      <TitleBlock
        title="Leave"
        sub={manager ? `Requests go to ${manager.name}. Approved leave lowers your load line for those days.` : "Approved leave lowers your load line for those days."}
        stats={[
          { label: "Waiting", value: leaves.filter((l) => l.status === "PENDING").length },
          { label: "Approved ahead", value: `${daysAhead} day${daysAhead === 1 ? "" : "s"}` },
          { label: "Next holiday", value: holidays[0] ? fmtShort(toDay(holidays[0].date)) : "None" },
        ]}
      />
      <div className="grid gap-4 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <Panel title="Request leave">
            <ActionForm action={requestLeave} resetOnOk className="space-y-3 p-3.5">
              <div>
                <label className="label" htmlFor="type">Type</label>
                <select id="type" name="type" className="field" defaultValue="CASUAL">
                  {LEAVE_TYPES.map((t) => <option key={t} value={t}>{LEAVE_LABEL[t]}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label" htmlFor="start">First day</label>
                  <input id="start" name="start" type="date" required min={today} className="field num" />
                </div>
                <div>
                  <label className="label" htmlFor="end">Last day</label>
                  <input id="end" name="end" type="date" min={today} className="field num" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="halfDay" /> Half day (single date only)
              </label>
              <div>
                <label className="label" htmlFor="reason">Reason</label>
                <input id="reason" name="reason" maxLength={280} className="field" placeholder="Optional, shown to your approver" />
              </div>
              <Submit className="btn btn-plate">Send request</Submit>
            </ActionForm>
          </Panel>
          <Panel title="Holidays at your centre">
            {holidays.length === 0 ? (
              <p className="p-3.5 text-sm text-ink-2">No holidays are on the calendar for the next four months.</p>
            ) : (
              <ul className="text-sm">
                {holidays.map((h) => (
                  <li key={h.id} className="flex justify-between gap-3 border-b border-rule px-3.5 py-2 last:border-b-0">
                    <span>{h.name}{h.centreId && <span className="ml-2 text-xs text-ink-3">this centre only</span>}</span>
                    <span className="num text-ink-2">{fmtWeekday(toDay(h.date))} {fmtShort(toDay(h.date))}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="My requests">
          {leaves.length === 0 ? (
            <div className="p-3.5"><Empty title="No leave on record">Requests you send appear here with their status and any note from your approver.</Empty></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table min-w-[36rem]">
                <thead><tr><th>Dates</th><th>Type</th><th>Status</th><th>Note</th><th /></tr></thead>
                <tbody>
                  {leaves.map((l) => {
                    const [label, cls] = STATUS[l.status];
                    const canCancel = l.status === "PENDING" || (l.status === "APPROVED" && toDay(l.startDate) > today);
                    return (
                      <tr key={l.id}>
                        <td className="num whitespace-nowrap font-semibold">{fmtRange(toDay(l.startDate), toDay(l.endDate))}{l.halfDay && <span className="ml-1 font-normal text-ink-3">half day</span>}</td>
                        <td className="whitespace-nowrap">{LEAVE_LABEL[l.type]}</td>
                        <td><span className={cls}>{label}</span></td>
                        <td className="text-ink-2">{l.decisionNote ? `${l.approver?.name ?? "Approver"}: ${l.decisionNote}` : l.reason}</td>
                        <td className="text-right">
                          {canCancel && (
                            <ActionForm action={cancelLeave} noteClassName="mt-1">
                              <input type="hidden" name="leaveId" value={l.id} />
                              <Submit className="btn btn-sm">Cancel</Submit>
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
