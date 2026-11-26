/** Turns members and a load bundle into rows for the load chart. */
import type { LoadRow } from "@/components/load-table";
import type { ChartDay } from "@/components/load-chart";
import type { Day } from "./dates";
import { inWindow, totals, type DayLoad } from "./engine";
import type { LoadBundle } from "./load";
import type { Member, ScopeUnit } from "./scope";

const depthOf = (path: string) => path.split("/").filter(Boolean).length;

/** Options for a unit picker, indented by depth. */
export const unitOptions = (units: ScopeUnit[]) => {
  const base = Math.min(...units.map((u) => depthOf(u.path)));
  return units.map((u) => ({ value: u.id, label: `${" ".repeat(depthOf(u.path) - base)}${u.name}` }));
};

export function personRows(members: Member[], b: LoadBundle, from: Day, to: Day): LoadRow[] {
  return members.flatMap((m): LoadRow[] => {
    const loads = b.loads.get(m.id);
    if (!loads) return [];
    const days = inWindow(loads, from, to);
    const t = totals(days);
    return [{ id: m.id, href: `/people/${m.id}`, name: m.name, sub: m.title, badge: m.share < 100 && m.share > 0 ? `${m.share}% here` : undefined, days, ...t }];
  });
}

/**
 * One unit as a single row: every member's day, weighted by their share in the unit.
 * A person split 60/40 gives this unit 60% of both their capacity and their load, which is an
 * approximation for people working across teams.
 */
export function unitRow(unit: { id: string; name: string }, members: Member[], b: LoadBundle, from: Day, to: Day, href: string, sub?: string): LoadRow {
  const acc = new Map<Day, ChartDay>();
  for (const m of members) {
    const w = m.share / 100;
    for (const d of inWindow(b.loads.get(m.id) ?? [], from, to)) {
      const a = acc.get(d.day) ?? acc.set(d.day, { day: d.day, capacity: 0, load: 0, logged: 0, leave: null, holiday: false }).get(d.day)!;
      a.capacity += d.capacity * w;
      a.load += d.load * w;
      a.logged += d.logged * w;
    }
  }
  const days = [...acc.values()].sort((x, y) => x.day.localeCompare(y.day));
  const peak = Math.max(1, ...days.map((d) => Math.max(d.capacity, d.load)));
  return { id: unit.id, href, name: unit.name, sub, days, ...totals(days), max: peak * 1.25, unit: true };
}

/** Collapses days into weeks (each starting on a Monday in `mondays`). */
export function byWeek(days: DayLoad[], mondays: Day[], today: Day): ChartDay[] {
  return mondays.map((mon, i) => {
    const end = mondays[i + 1] ?? "9999-12-31";
    const w = days.filter((d) => d.day >= mon && d.day < end);
    return {
      // A week that has started but not ended is drawn as planned; finished weeks as logged.
      day: end <= today ? mon : today > mon ? today : mon,
      capacity: w.reduce((s, d) => s + d.capacity, 0),
      load: w.reduce((s, d) => s + d.load, 0),
      logged: w.reduce((s, d) => s + d.logged, 0),
      leave: null,
      holiday: false,
    };
  });
}

/** `count` Mondays starting at `from`. */
export const mondaysFrom = (from: Day, count: number): Day[] => {
  const out: Day[] = [];
  const d = new Date(`${from}T00:00:00Z`);
  for (let i = 0; i < count; i++) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 7);
  }
  return out;
};

/** People as rows of weeks. The bundle must cover mondays[0] to the Sunday after the last Monday. */
export function personWeekRows(members: Member[], b: LoadBundle, mondays: Day[]): LoadRow[] {
  return members.flatMap((m): LoadRow[] => {
    const loads = b.loads.get(m.id);
    if (!loads) return [];
    const days = byWeek(loads, mondays, b.today);
    const peak = Math.max(1, ...days.map((d) => Math.max(d.capacity, d.load)));
    return [{ id: m.id, href: `/people/${m.id}`, name: m.name, sub: m.title, badge: m.share < 100 && m.share > 0 ? `${m.share}% here` : undefined, days, ...totals(days), max: peak * 1.25 }];
  });
}

/** One unit as a single row of weeks, each member weighted by their share in the unit. */
export function unitWeekRow(unit: { id: string; name: string }, members: Member[], b: LoadBundle, mondays: Day[], href: string, sub?: string): LoadRow {
  const weeks = mondays.map((mon): ChartDay => ({ day: mon, capacity: 0, load: 0, logged: 0, leave: null, holiday: false }));
  for (const m of members) {
    const w = m.share / 100;
    byWeek(b.loads.get(m.id) ?? [], mondays, b.today).forEach((d, i) => {
      weeks[i].day = d.day;
      weeks[i].capacity += d.capacity * w;
      weeks[i].load += d.load * w;
      weeks[i].logged += d.logged * w;
    });
  }
  const peak = Math.max(1, ...weeks.map((d) => Math.max(d.capacity, d.load)));
  return { id: unit.id, href, name: unit.name, sub, days: weeks, ...totals(weeks), max: peak * 1.25, unit: true };
}
