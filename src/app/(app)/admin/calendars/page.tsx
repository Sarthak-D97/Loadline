import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { ParamSelect } from "@/components/pickers";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { deleteHoliday, saveHoliday } from "@/lib/actions/admin";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, fmtFull, fmtWeekday, fromDay, toDay, today as getToday } from "@/lib/dates";

export const metadata: Metadata = { title: "Calendars" };

interface Row {
  id: string;
  date: Date;
  name: string;
  centre: { name: string } | null;
}

function HolidayTable({ rows }: { rows: Row[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="table min-w-[34rem]">
        <thead><tr><th>Date</th><th>Holiday</th><th>Applies to</th><th /></tr></thead>
        <tbody>
          {rows.map((h) => (
            <tr key={h.id}>
              <td className="num whitespace-nowrap font-semibold"><span className="font-normal text-ink-3">{fmtWeekday(toDay(h.date))}</span> {fmtFull(toDay(h.date))}</td>
              <td>{h.name}</td>
              <td className="whitespace-nowrap">{h.centre?.name ?? "All centres"}</td>
              <td className="r">
                <ActionForm action={deleteHoliday} noteClassName="mt-1">
                  <input type="hidden" name="id" value={h.id} />
                  <Submit className="btn btn-sm">Delete</Submit>
                </ActionForm>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function AdminCalendarsPage({ searchParams }: { searchParams: Promise<{ centre?: string }> }) {
  await requireRole("ADMIN");
  const sp = await searchParams;
  const today = getToday();
  const [centres, all] = await Promise.all([
    db.orgUnit.findMany({ where: { type: "CENTRE" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.holiday.findMany({ where: { date: { gte: fromDay(addDays(today, -90)) } }, orderBy: { date: "asc" }, select: { id: true, date: true, name: true, centreId: true, centre: { select: { name: true } } } }),
  ]);
  const centre = centres.find((c) => c.id === sp.centre);
  const ahead = all.filter((h) => toDay(h.date) >= today);
  // A centre's calendar is the holidays everyone gets plus its own.
  const applies = (h: { centreId: string | null }) => !centre || !h.centreId || h.centreId === centre.id;
  const upcoming = ahead.filter(applies);
  const past = all.filter((h) => toDay(h.date) < today && applies(h)).reverse();

  return (
    <>
      <TitleBlock
        title="Calendars"
        sub="A holiday sets capacity to zero that day for everyone based at the centres it applies to, so work is not planned onto it."
        stats={[
          { label: "Holidays, next 90 days", value: ahead.filter((h) => toDay(h.date) <= addDays(today, 90)).length },
          { label: "Centres with their own holidays", value: `${new Set(ahead.flatMap((h) => (h.centreId ? [h.centreId] : []))).size} of ${centres.length}`, hint: "Centres with at least one upcoming holiday that applies only to them" },
        ]}
      >
        <ParamSelect name="centre" label="Calendar for" value={centre?.id ?? ""} options={[{ value: "", label: "All centres" }, ...centres.map((c) => ({ value: c.id, label: c.name }))]} />
      </TitleBlock>

      <div className="grid items-start gap-4 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel title="Add holiday">
          <ActionForm key={centre?.id ?? "all"} action={saveHoliday} resetOnOk className="space-y-3 p-3.5">
            <div>
              <label className="label" htmlFor="date">Date</label>
              <input id="date" name="date" type="date" required className="field num" />
            </div>
            <div>
              <label className="label" htmlFor="name">Name</label>
              <input id="name" name="name" required maxLength={80} className="field" placeholder="Republic Day" />
            </div>
            <div>
              <label className="label" htmlFor="centreId">Applies to</label>
              <select id="centreId" name="centreId" className="field" defaultValue={centre?.id ?? ""}>
                <option value="">All centres</option>
                {centres.map((c) => <option key={c.id} value={c.id}>{c.name} only</option>)}
              </select>
            </div>
            <p className="text-xs text-ink-3">People with no home centre only get the holidays that apply to all centres.</p>
            <Submit className="btn btn-plate">Add holiday</Submit>
          </ActionForm>
        </Panel>

        <div className="min-w-0 space-y-4">
          <Panel title={centre ? `Upcoming at ${centre.name}` : "Upcoming"} aside={<span className="num">{upcoming.length}</span>}>
            {upcoming.length === 0 ? (
              <div className="p-3.5">
                <Empty title="No holidays ahead">Add the public holidays each centre observes. Until then every working day counts as full capacity.</Empty>
              </div>
            ) : (
              <HolidayTable rows={upcoming} />
            )}
          </Panel>
          <Panel title="Past 90 days" aside={<span className="num">{past.length}</span>}>
            {past.length === 0 ? (
              <div className="p-3.5">
                <Empty title="No holidays in the last 90 days">Holidays stay listed here for 90 days after they pass, in case one was entered on the wrong date.</Empty>
              </div>
            ) : (
              <HolidayTable rows={past} />
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
