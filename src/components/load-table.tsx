import { Network } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { fmtHours, fmtShort, type Day } from "@/lib/dates";
import { LoadCells, LoadHeader, type ChartDay } from "./load-chart";
import { ScrollNow } from "./scroll-now";
import { Initials } from "./ui";

export interface LoadRow {
  id: string;
  href: string;
  name: string;
  sub?: ReactNode;
  /** Shown after the name, e.g. "60% here" for a person who gives this unit part of their week. */
  badge?: string;
  days: ChartDay[];
  capacity: number;
  load: number;
  pct: number;
  free: number;
  over: number;
  /** Chart scale in hours, for rows that add up several people. */
  max?: number;
  /** Rows that stand for a unit get an organization mark, not initials. */
  unit?: boolean;
}

/**
 * The load chart: one row per person or unit, one column per day (or week).
 * Bars rise to the capacity line; whatever is above it is hatched.
 */
export function LoadTable({
  rows,
  days,
  today,
  overPct = 100,
  weeks = false,
  nameLabel = "Person",
}: {
  rows: LoadRow[];
  days: Day[];
  today: Day;
  overPct?: number;
  /** Each column is a week starting on that day. */
  weeks?: boolean;
  nameLabel?: string;
}) {
  const columns = weeks ? `repeat(${days.length}, minmax(2.75rem, 1fr))` : undefined;
  // Week columns have a floor, so the table must be at least that wide or they spill into the totals.
  const minWidth = weeks ? `max(40rem, ${16 + days.length * 2.75}rem)` : undefined;
  // --mid gives the week columns a real floor; without it the name column grows into their space.
  const grid = "grid grid-cols-[9.5rem_var(--mid)_6.5rem] lg:grid-cols-[minmax(9rem,13.5rem)_var(--mid)_7rem]";
  // The name column stays put while the days scroll sideways on a narrow screen.
  const pin = "max-lg:sticky max-lg:left-0 max-lg:z-[2] max-lg:border-r max-lg:border-rule-strong max-lg:bg-sheet";
  const unit = weeks ? "week" : "day";

  return (
    <div className="max-lg:overflow-x-auto" data-scroller>
      <ScrollNow />
      <div className="min-w-[40rem]" style={{ minWidth, ["--mid" as string]: weeks ? `minmax(${days.length * 2.75}rem, 1fr)` : "minmax(0, 1fr)" }}>
        <div className={`${grid} border-b border-ink bg-sheet lg:sticky lg:top-0 lg:z-10`}>
          <div data-pinned className={`flex items-end px-3.5 pb-1.5 text-xs font-semibold text-ink-3 max-lg:px-2.5 ${pin}`}>{nameLabel}</div>
          {weeks ? (
            <div className="grid" style={{ gridTemplateColumns: columns }} aria-hidden>
              {days.map((d, i) => {
                const now = d <= today && (i === days.length - 1 || today < days[i + 1]);
                return (
                  <div key={d} data-now={now ? "true" : undefined} className="flex h-11 flex-col items-center justify-end border-l border-rule pt-1 pb-1.5">
                    {/* Month over day, like the daily header, so narrow columns never wrap unevenly. */}
                    <span className="text-xs leading-4 text-ink-3">{fmtShort(d).split(" ")[1]}</span>
                    <span className={`num px-1 text-sm leading-4 font-semibold ${now ? "bg-ink text-sheet" : ""}`}>{fmtShort(d).split(" ")[0]}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <LoadHeader days={days} today={today} />
          )}
          <div className="flex items-end justify-end border-l border-rule-strong px-3 pb-1.5 text-xs font-semibold text-ink-3">Load / capacity</div>
        </div>

        {rows.map((r) => {
          const isOver = r.pct > overPct;
          // Days (or weeks) that go over on their own, even when the whole period does not.
          const spikes = r.days.filter((d) => d.load > d.capacity + 0.05).length;
          return (
            <div key={r.id} className={`${grid} border-b border-rule last:border-b-0 hover:bg-white/60`} style={{ ["--lc-h" as string]: "2.75rem" }}>
              <div className={`flex min-w-0 items-center gap-2 px-3.5 max-lg:px-2.5 ${pin}`}>
                {r.unit ? <Network size={15} strokeWidth={1.75} className="shrink-0 text-ink-2" aria-hidden /> : <Initials name={r.name} size={26} />}
                <span className="min-w-0 leading-tight">
                  <Link href={r.href} className="block truncate text-sm font-semibold text-ink no-underline hover:underline">
                    {r.name}
                  </Link>
                  <span className="block truncate text-xs text-ink-3">
                    <span className={`num font-bold lg:hidden ${isOver ? "text-redline-ink" : "text-ink"}`}>{r.pct > 400 ? "400+" : r.pct}%{r.badge || r.sub ? " · " : ""}</span>
                    {r.badge && <span className="num text-ink-2">{r.badge}{r.sub ? " · " : ""}</span>}
                    {r.sub}
                  </span>
                </span>
              </div>
              <LoadCells days={r.days} today={today} max={r.max} columns={columns} labels={weeks ? r.days.map((d, i) => `Week of ${fmtShort(days[i])}: ${fmtHours(d.load)}h against ${fmtHours(d.capacity)}h`) : undefined} />
              <div className="flex flex-col items-end justify-center border-l border-rule-strong px-3 leading-tight">
                <span className={`num text-sm font-bold ${isOver ? "text-redline-ink" : ""}`}>{r.pct > 400 ? "400+" : r.pct}%</span>
                <span className="num text-right text-xs text-ink-3">
                  {isOver ? (
                    <span className="font-semibold text-redline-ink">{fmtHours(r.over)}h over</span>
                  ) : spikes > 0 ? (
                    // Under the line for the period as a whole, but not on every day: say so, in ink.
                    <span className="font-semibold text-ink" data-tip={`${fmtHours(r.free)}h free across the period`}>{spikes} {unit}{spikes === 1 ? "" : "s"} over</span>
                  ) : (
                    `${fmtHours(r.free)}h free`
                  )}
                </span>
              </div>
              <span className="sr-only">
                {r.name}: {r.pct}% of capacity, {fmtHours(r.load)} of {fmtHours(r.capacity)} hours.
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
