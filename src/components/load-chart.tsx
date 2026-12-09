import type { CSSProperties, ReactNode } from "react";
import { fmtDayNum, fmtHours, fmtMonth, fmtShort, fmtWeekday, isWeekend, weekdayIdx, type Day } from "@/lib/dates";

export interface ChartDay {
  day: Day;
  capacity: number;
  load: number;
  logged: number;
  leave: "full" | "half" | null;
  holiday: boolean;
  /** Hours a proposed assignment would add: drawn in plate yellow on top of the load. */
  added?: number;
}

/** Hours the chart is tall for one person. An eight-hour line sits two thirds of the way up. */
const MAX = 12;

/** Weekends are narrow: they rarely carry capacity, but they keep the calendar honest. */
export const chartColumns = (days: Day[]): string => days.map((d) => (isWeekend(d) ? "minmax(0.75rem, 0.4fr)" : "minmax(1.75rem, 1fr)")).join(" ");

function describe(d: ChartDay, today: Day): string {
  const when = `${fmtWeekday(d.day)} ${fmtShort(d.day)}`;
  if (d.holiday) return `${when}: holiday`;
  if (d.leave === "full") return `${when}: on leave`;
  if (d.capacity === 0) return d.load > 0 ? `${when}: ${fmtHours(d.load)}h on a day off` : `${when}: day off`;
  const kind = d.day < today ? "logged" : "planned";
  const over = d.load - d.capacity;
  const add = d.added ? `, plus ${fmtHours(d.added)}h from this task` : "";
  return `${when}: ${fmtHours(d.load)}h ${kind} of ${fmtHours(d.capacity)}h${d.leave === "half" ? " (half day)" : ""}${add}${over > 0.05 ? `, ${fmtHours(over)}h over the line` : ""}`;
}

/** One day of one person: load rising to the capacity line, the excess hatched above it. */
export function LoadCell({ d, today, index = 0, max = MAX, label }: { d: ChartDay; today: Day; index?: number; max?: number; label?: string }) {
  const pct = (h: number) => `${(Math.min(Math.max(h, 0), max) / max) * 100}%`;
  const off = d.capacity === 0;
  const added = d.added ?? 0;
  const past = d.day < today;
  const loggedPart = past ? d.load : d.day === today ? Math.min(d.logged, d.load) : 0;
  const base = Math.min(d.load, d.capacity);
  const top = d.load + added;
  const style = { "--i": index } as CSSProperties;

  return (
    <div
      className={`lc-cell ${off && (d.holiday || d.leave) ? "hatch-off" : ""}`}
      data-weekend={off && !d.holiday && !d.leave ? "true" : undefined}
      data-today={d.day === today ? "true" : undefined}
      data-monday={weekdayIdx(d.day) === 0 ? "true" : undefined}
      data-tip={label ?? describe(d, today)}
      style={weekdayIdx(d.day) === 0 ? { borderLeftColor: "var(--color-rule-strong)" } : undefined}
    >
      {off && (d.holiday || d.leave) && (
        <span className="num absolute inset-0 flex items-center justify-center text-xs font-semibold text-ink-3">{d.holiday ? "H" : "L"}</span>
      )}
      {/* Within the line: logged in ink, planned in grey. */}
      {base > 0 && <div className={`lc-fill ${past ? "lc-logged" : "lc-planned"}`} style={{ ...style, height: pct(base) }} />}
      {!past && loggedPart > 0 && <div className="lc-fill lc-logged" style={{ ...style, height: pct(Math.min(loggedPart, d.capacity)) }} />}
      {/* The proposed assignment, up to the line. */}
      {added > 0 && d.load < d.capacity && (
        <div className="lc-fill lc-preview" style={{ bottom: pct(d.load), height: `calc(${pct(Math.min(top, d.capacity))} - ${pct(d.load)})` }} />
      )}
      {/* Anything above the line. */}
      {top > d.capacity + 0.05 && (
        <div
          className="lc-fill hatch-over"
          style={{ ...style, bottom: pct(d.capacity), height: `calc(${pct(top)} - ${pct(d.capacity)})`, boxShadow: added > 0 ? "inset 0 0 0 1px var(--color-ink)" : "inset 0 1px 0 var(--color-redline)" }}
        />
      )}
      {!off && <div className="lc-cap" style={{ bottom: pct(d.capacity) }} />}
    </div>
  );
}

export function LoadCells({
  days,
  today,
  className = "",
  max,
  columns,
  labels,
}: {
  days: ChartDay[];
  today: Day;
  className?: string;
  /** Hours at the top of the chart. Defaults to 12 for a single person. */
  max?: number;
  /** Override the column template, e.g. equal columns when each cell is a week. */
  columns?: string;
  labels?: string[];
}) {
  return (
    <div className={`grid ${className}`} style={{ gridTemplateColumns: columns ?? chartColumns(days.map((d) => d.day)) }} aria-hidden>
      {days.map((d, i) => (
        <LoadCell key={d.day} d={d} today={today} index={i} max={max} label={labels?.[i]} />
      ))}
    </div>
  );
}

/** Day labels above the chart. Mondays carry the month so a long range stays readable. */
export function LoadHeader({ days, today }: { days: Day[]; today: Day }) {
  return (
    <div className="grid" style={{ gridTemplateColumns: chartColumns(days) }} aria-hidden>
      {days.map((d) => {
        const weekend = isWeekend(d);
        const isToday = d === today;
        return (
          <div
            key={d}
            data-now={isToday ? "true" : undefined}
            className={`flex h-11 flex-col items-center justify-end border-l pt-1 pb-1.5 ${weekdayIdx(d) === 0 ? "border-rule-strong" : "border-rule"}`}
          >
            {!weekend && (
              <>
                <span className="text-xs leading-4 text-ink-3">{weekdayIdx(d) === 0 ? fmtMonth(d) : fmtWeekday(d).slice(0, 2)}</span>
                <span className={`num px-1 text-sm leading-4 font-semibold ${isToday ? "bg-ink text-sheet" : ""}`}>{fmtDayNum(d)}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Item({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {swatch}
      {children}
    </span>
  );
}

export function LoadLegend({ preview = false }: { preview?: boolean }) {
  const box = "inline-block h-3 w-4 border border-rule-strong";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
      <Item swatch={<span className={`${box} bg-ink`} />}>Logged</Item>
      <Item swatch={<span className={`${box} bg-planned`} />}>Planned</Item>
      <Item swatch={<span className="inline-block w-4 border-t-[1.5px] border-ink" />}>Capacity</Item>
      <Item swatch={<span className={`${box} hatch-over`} />}>Over the line</Item>
      <Item swatch={<span className={`${box} hatch-off`} />}>Leave or holiday</Item>
      {preview && <Item swatch={<span className={`${box} bg-plate`} />}>This task</Item>}
    </div>
  );
}
