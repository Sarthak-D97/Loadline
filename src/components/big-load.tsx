import { fmtHours, type Day } from "@/lib/dates";
import { LoadCells, LoadHeader, chartColumns, type ChartDay } from "./load-chart";
import { ScrollNow } from "./scroll-now";

/** One person's load line at reading size, with the hours for each day printed under it. */
export function BigLoad({ days, today }: { days: ChartDay[]; today: Day }) {
  return (
    <div className="overflow-x-auto" data-scroller>
      <ScrollNow />
      <div className="grid min-w-[34rem] grid-cols-[2rem_minmax(0,1fr)]">
        <div data-pinned className="border-b border-ink" />
        <div className="border-b border-ink"><LoadHeader days={days.map((d) => d.day)} today={today} /></div>
        {/* The scale: the chart is twelve hours tall, with a tick every four. */}
        <div className="num relative text-xs text-ink-3" aria-hidden>
          {[12, 8, 4, 0].map((h) => (
            <span key={h} className="absolute right-1.5 leading-none" style={{ bottom: `calc(${(h / 12) * 100}% - ${h === 0 ? 0 : h === 12 ? 0.75 : 0.375}rem)` }}>{h}</span>
          ))}
        </div>
        <div style={{ ["--lc-h" as string]: "7.5rem" }}><LoadCells days={days} today={today} /></div>
        <div className="num border-t border-rule-strong py-1 pr-1.5 text-right text-xs leading-4 text-ink-3" aria-hidden>h</div>
        <div className="grid border-t border-rule-strong" style={{ gridTemplateColumns: chartColumns(days.map((d) => d.day)) }}>
          {days.map((d) => (
            <div key={d.day} className="num border-l border-rule py-1 text-center text-xs leading-4">
              {d.capacity > 0 && (
                <>
                  <span className={d.load + (d.added ?? 0) > d.capacity + 0.05 ? "font-bold text-redline-ink" : "font-semibold"}>{fmtHours(d.load + (d.added ?? 0))}</span>
                  <span className="text-ink-3">/{fmtHours(d.capacity)}</span>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
