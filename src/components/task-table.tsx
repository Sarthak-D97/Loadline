import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { diffDays, fmtHours, fmtRelative, fmtShort, type Day } from "@/lib/dates";
import type { TaskRow } from "@/lib/views";
import { QuickLog, StatusSelect } from "./task-bits";
import { Beam, Priority, RiskTag, StatusMark } from "./ui";

/** A due date on one line: "23 Nov · in 3 days". Past dates on open work are redline. */
export function Due({ due, today, status }: { due: Day | null; today: Day; status?: string }) {
  if (!due) return <span className="text-ink-3">No date</span>;
  const closed = status === "DONE" || status === "CANCELLED";
  const n = diffDays(today, due);
  const near = !closed && n >= -30 && n <= 7;
  return (
    <span className={`num whitespace-nowrap ${!closed && n < 0 ? "font-semibold text-redline-ink" : ""}`}>
      {fmtShort(due)}
      {near && <span className={n < 0 ? "" : "text-ink-3"}> · {fmtRelative(due, today)}</span>}
    </span>
  );
}

// Below the `lg` breakpoint each row becomes a stacked block: title first, then status and risk,
// then dates and hours. One set of markup, so no control is ever duplicated.
const cell = "max-lg:block max-lg:border-0 max-lg:p-0";
const row = "max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-1.5 max-lg:border-b max-lg:border-rule max-lg:px-3.5 max-lg:py-2.5 max-lg:last:border-b-0";

export function TaskTable({
  rows,
  today,
  owner = false,
  unit = false,
  editable = false,
  log = false,
  reason = false,
  limit,
  groupBy,
  empty,
}: {
  rows: TaskRow[];
  today: Day;
  /** Show who owns each task. */
  owner?: boolean;
  unit?: boolean;
  /** The viewer may change status from the row. */
  editable?: boolean;
  /** Show the quick time-log control: on every open row, or only on rows the function accepts. */
  log?: boolean | ((t: TaskRow) => boolean);
  /** Show why each task is at risk, in place of the hours column. */
  reason?: boolean;
  /** Print at most this many rows; the caller says what was left out. */
  limit?: number;
  /** Group heading for a row. Rows must already be sorted so each group is contiguous. */
  groupBy?: (t: TaskRow) => string;
  empty: ReactNode;
}) {
  if (!rows.length) return <>{empty}</>;
  const all = rows;
  if (limit) rows = rows.slice(0, limit);
  // Fixed widths in rem. The title takes what is left; in a "why" table the reason shares that space with it.
  const widths = { status: editable ? 7.75 : 7.5, owner: owner ? 7.5 : 0, unit: unit ? 8.5 : 0, priority: 2.25, due: 6, hours: reason ? 0 : 8.25, log: log ? 8 : 0, risk: reason ? 0 : 5.5 };
  const fixed = Object.values(widths).reduce((s, w) => s + w, 0);
  const columns = 4 + [owner, unit, !reason, reason, log, !reason].filter(Boolean).length; // status, task, priority and due are always there
  const col = (w: number) => (w ? <col style={{ width: `${w}rem` }} /> : null);
  // The heading to print above a row: its group name when it differs from the row before.
  const headings = rows.map((t, i) => {
    const g = groupBy?.(t) ?? "";
    return g && (i === 0 || g !== groupBy?.(rows[i - 1])) ? g : "";
  });

  return (
    <div className="lg:overflow-x-auto">
      <table className="table max-lg:block lg:min-w-[var(--tt-min)] lg:table-fixed" style={{ "--tt-min": `${fixed + (reason ? 22 : 10)}rem` } as CSSProperties}>
        <colgroup>
          {col(widths.status)}
          <col />
          {col(widths.owner)}
          {col(widths.unit)}
          {col(widths.priority)}
          {col(widths.due)}
          {col(widths.hours)}
          {reason && <col />}
          {col(widths.log)}
          {col(widths.risk)}
        </colgroup>
        <thead className="max-lg:hidden">
          <tr>
            <th>Status</th>
            <th>Task</th>
            {owner && <th>Owner</th>}
            {unit && <th>Team</th>}
            <th><span className="sr-only">Priority</span></th>
            <th>Due</th>
            {!reason && <th>Hours</th>}
            {reason && <th>Why it is at risk</th>}
            {log && <th>Log time</th>}
            {!reason && <th><span className="sr-only">Risk</span></th>}
          </tr>
        </thead>
        <tbody className="max-lg:block">
          {rows.map((t, i) => {
            const closed = t.status === "DONE" || t.status === "CANCELLED";
            const heading = headings[i];
            const n = t.due ? diffDays(today, t.due) : null;
            const late = !closed && n !== null && n < 0;
            return [
              heading && (
                <tr key={`group:${heading}`} className="max-lg:block hover:!bg-transparent">
                  <th colSpan={columns} scope="colgroup" className="!border-b-rule-strong !pt-3 !pb-1 max-lg:block max-lg:px-3.5">
                    {heading} <span className="num font-normal">· {all.filter((r) => groupBy?.(r) === heading).length}</span>
                  </th>
                </tr>
              ),
              <tr key={t.id} className={row}>
                <td className={`${cell} max-lg:order-2`}>{editable && !closed ? <StatusSelect taskId={t.id} status={t.status} title={t.title} /> : <StatusMark status={t.status} />}</td>
                <td className={`${cell} max-lg:order-1 max-lg:col-span-2`}>
                  <Link href={`/tasks/${t.key}`} className={`block font-semibold text-ink no-underline hover:underline lg:line-clamp-2 ${closed ? "line-through decoration-ink-3" : ""}`}>
                    {t.title}
                  </Link>
                  <span className="num block text-xs text-ink-3 lg:truncate">
                    {t.key}
                    {t.project && <> · {t.project.name}</>}
                    {owner && <span className="lg:hidden"> · {t.assignee?.name ?? "no owner"}</span>}
                  </span>
                </td>
                {owner && (
                  <td className="truncate max-lg:hidden">
                    {t.assignee ? (
                      <Link href={`/people/${t.assignee.id}`} className="text-ink no-underline hover:underline">{t.assignee.name}</Link>
                    ) : (
                      <span className="tag tag-ink">No owner</span>
                    )}
                  </td>
                )}
                {unit && <td className="truncate text-ink-2 max-lg:hidden">{t.unit.name}</td>}
                <td className="max-lg:hidden"><Priority priority={t.priority} /></td>
                <td className={`${cell} num max-lg:order-4 lg:leading-tight`}>
                  {t.due ? (
                    <>
                      <span className={`whitespace-nowrap lg:block ${late ? "font-semibold text-redline-ink" : ""}`}>{fmtShort(t.due)}</span>
                      {!closed && n !== null && n >= -30 && n <= 7 && (
                        <span className={`whitespace-nowrap text-xs lg:block ${late ? "font-semibold text-redline-ink" : "text-ink-3"}`}><span className="lg:hidden"> · </span>{fmtRelative(t.due, today)}</span>
                      )}
                    </>
                  ) : (
                    <span className="text-ink-3">No date</span>
                  )}
                </td>
                {!reason && (
                  <td className={`${cell} max-lg:order-5 max-lg:w-36`}>
                    <span className="num block whitespace-nowrap text-xs text-ink-2">
                      {closed || t.remaining === 0 ? `${fmtHours(t.logged)}h of ${fmtHours(t.estimate)}h` : `${fmtHours(t.remaining)}h left of ${fmtHours(t.estimate)}h`}
                    </span>
                    <span className="mt-1 block"><Beam load={t.logged} capacity={t.estimate} height={6} /></span>
                  </td>
                )}
                {reason && (
                  <td className={`${cell} text-ink-2 max-lg:order-5 max-lg:col-span-2 max-lg:text-sm`}>
                    <span className="mr-1.5 inline-block align-middle"><RiskTag risk={t.risk.risk} /></span>
                    {t.risk.reason}
                  </td>
                )}
                {log && <td className={`${cell} max-lg:order-6 max-lg:col-span-2 max-lg:empty:hidden`}>{!closed && (log === true || log(t)) && <QuickLog taskId={t.id} title={t.title} />}</td>}
                {!reason && <td className={`${cell} text-right max-lg:order-3`}><RiskTag risk={t.risk.risk} reason={t.risk.reason} /></td>}
              </tr>,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
