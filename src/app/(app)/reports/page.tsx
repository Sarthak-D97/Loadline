import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ParamSelect } from "@/components/pickers";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { addDays, fmtFull, fmtRange, today as getToday } from "@/lib/dates";
import { period, REPORTS, RUN } from "@/lib/reports";
import { resolveUnit, unitMembers } from "@/lib/scope";
import { unitOptions } from "@/lib/teamview";

export const metadata: Metadata = { title: "Reports" };

/** Rows drawn on the page. The export always carries every row. */
const SHOWN = 500;
/** Report cells that hold a day, or a day and a time. */
const STAMP = /^(\d{4}-\d{2}-\d{2})( \d{2}:\d{2})?$/;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ report?: string; unit?: string; from?: string; to?: string; person?: string }> }) {
  const me = await requireMe();
  const sp = await searchParams;
  const scope = await resolveUnit(me, sp.unit);
  if (!scope) notFound();
  const { unit, units } = scope;

  const today = getToday();
  const report = REPORTS.find((r) => r.id === sp.report) ?? REPORTS[0];
  const asked = period(sp.from, sp.to);
  const { from, to } = asked ?? { from: addDays(today, -27), to: today };
  const members = await unitMembers(unit.path);
  const person = members.find((m) => m.id === sp.person);
  const data = await RUN[report.id]({ unitPath: unit.path, from, to, personId: person?.id });

  const filters = { unit: unit.id, from, to, ...(person ? { person: person.id } : {}) };
  const numeric = data.columns.map((_, c) => data.rows.length > 0 && data.rows.every((r) => typeof r[c] === "number"));
  const rows = data.rows.slice(0, SHOWN);

  return (
    <>
      <TitleBlock
        title="Reports"
        sub={`${report.label} · ${unit.name}${person ? ` · ${person.name}` : ""} · ${report.id === "risk" ? `as of ${fmtFull(today)}` : fmtRange(from, to)}`}
        stats={[
          { label: "Rows", value: data.rows.length },
          ...(data.stat ? [{ label: data.stat.label, value: data.stat.value, tone: data.stat.over ? ("over" as const) : undefined }] : []),
        ]}
      >
        <a href={`/api/export/${report.id}?${new URLSearchParams(filters)}`} download className="btn btn-plate">Export CSV</a>
      </TitleBlock>

      <nav aria-label="Report" className="no-print mb-4 flex flex-wrap gap-2">
        {REPORTS.map((r) => (
          <Link
            key={r.id}
            href={`/reports?${new URLSearchParams({ report: r.id, ...filters })}`}
            aria-current={r.id === report.id ? "page" : undefined}
            className={`btn ${r.id === report.id ? "border-ink bg-ink text-sheet" : ""}`}
          >
            {r.label}
          </Link>
        ))}
      </nav>

      <Panel title={data.title} aside={<span className="num">{data.rows.length} row{data.rows.length === 1 ? "" : "s"}</span>}>
        <div className="no-print flex flex-wrap items-end gap-3 border-b border-rule-strong px-3.5 py-2.5">
          {units.length > 1 && <ParamSelect name="unit" label="Unit" value={unit.id} options={unitOptions(units)} clear={["person"]} />}
          <ParamSelect name="person" label="Person" value={person?.id ?? ""} options={[{ value: "", label: "Everyone" }, ...members.map((m) => ({ value: m.id, label: m.name }))]} />
          <form className="flex flex-wrap items-end gap-1">
            {Object.entries(sp).filter(([k, v]) => k !== "from" && k !== "to" && v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <label className="inline-flex flex-col gap-0.5">
              <span className="tb-label">From</span>
              <input name="from" type="date" required defaultValue={from} className="field num w-36" />
            </label>
            <label className="inline-flex flex-col gap-0.5">
              <span className="tb-label">To</span>
              <input name="to" type="date" required defaultValue={to} className="field num w-36" />
            </label>
            <button type="submit" className="btn">Apply</button>
            <span className="ml-1 self-center text-xs text-ink-3">At most 366 days.</span>
          </form>
        </div>
        {!asked && (sp.from || sp.to) && (
          <p role="alert" className="no-print border-b border-rule px-3.5 py-2 text-sm font-medium text-redline-ink">
            Those dates cannot be used, so this shows the last 28 days. Pick a first day on or before the last day, at most 366 days apart.
          </p>
        )}

        {data.rows.length === 0 ? (
          <div className="p-3.5">
            <Empty title={`Nothing to report for ${unit.name}`}>
              {report.id === "risk"
                ? "Open tasks appear here when they are overdue or will not fit in their owner's capacity before they are due. Right now every one of them fits."
                : `No ${report.label.toLowerCase()} rows fall inside ${fmtRange(from, to)}. Widen the dates, choose a larger unit, or set Person back to Everyone.`}
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[46rem]">
              <thead>
                <tr>
                  {data.columns.map((c, i) => <th key={c} className={numeric[i] ? "r" : undefined}>{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, r) => (
                  <tr key={r} className={row[0] === "Total" ? "font-semibold" : undefined}>
                    {row.map((v, c) => {
                      const when = typeof v === "string" ? STAMP.exec(v) : null;
                      const isKey = data.columns[c] === "Task";
                      return (
                        <td key={c} className={numeric[c] ? "r num" : when || isKey ? "num whitespace-nowrap" : undefined}>
                          {when ? `${fmtFull(when[1])}${when[2] ?? ""}` : isKey ? <Link href={`/tasks/${v}`} className="font-semibold text-ink no-underline hover:underline">{v}</Link> : v}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.rows.length > SHOWN && (
          <p className="border-t border-rule px-3.5 py-2 text-sm text-ink-2">
            Showing the first <span className="num">{SHOWN}</span> of <span className="num">{data.rows.length}</span> rows. Export the CSV to get all of them.
          </p>
        )}
      </Panel>
    </>
  );
}
