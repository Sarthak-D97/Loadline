/** Calendar days are plain 'YYYY-MM-DD' strings; stored in the database as UTC midnight. */
export type Day = string;

const pad = (n: number) => String(n).padStart(2, "0");

/** Today in the server's local time. LOADLINE_TODAY pins it (handy for demos on a weekend). */
export function today(): Day {
  const pinned = process.env.LOADLINE_TODAY;
  if (pinned && /^\d{4}-\d{2}-\d{2}$/.test(pinned)) return pinned;
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const toDay = (d: Date): Day => d.toISOString().slice(0, 10);
export const fromDay = (day: Day): Date => new Date(`${day}T00:00:00Z`);

export function addDays(day: Day, n: number): Day {
  const d = fromDay(day);
  d.setUTCDate(d.getUTCDate() + n);
  return toDay(d);
}

/** Monday = 0 ... Sunday = 6 */
export const weekdayIdx = (day: Day): number => (fromDay(day).getUTCDay() + 6) % 7;
export const isWeekend = (day: Day): boolean => weekdayIdx(day) >= 5;
export const mondayOf = (day: Day): Day => addDays(day, -weekdayIdx(day));

/** Inclusive list of days from `from` to `to`. Empty when `to` is before `from`. */
export function eachDay(from: Day, to: Day): Day[] {
  const out: Day[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export const diffDays = (a: Day, b: Day): number =>
  Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000);

/** The Monday planning should start from: this week on a weekday, next week on a weekend. */
export const planningMonday = (t: Day = today()): Day => (isWeekend(t) ? addDays(mondayOf(t), 7) : mondayOf(t));

const fmt = (opts: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...opts });
  return (day: Day) => f.format(fromDay(day));
};

export const fmtShort = fmt({ day: "numeric", month: "short" }); // 23 Nov
export const fmtLong = fmt({ weekday: "long", day: "numeric", month: "long" }); // Monday, 23 November
export const fmtFull = fmt({ day: "numeric", month: "short", year: "numeric" }); // 23 Nov 2026
export const fmtWeekday = fmt({ weekday: "short" }); // Mon
export const fmtDayNum = fmt({ day: "numeric" }); // 23
export const fmtMonth = fmt({ month: "short" }); // Nov

/**
 * A span of days. The year is left off when the span is in the current year, so it reads like
 * every other date on the screen: "23 to 27 Nov", "29 Dec to 2 Jan 2027".
 */
export function fmtRange(from: Day, to: Day): string {
  const end = to.slice(0, 4) === today().slice(0, 4) ? fmtShort(to) : fmtFull(to);
  if (from === to) return end;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${fmtDayNum(from)} to ${end}`;
  return `${fmtShort(from)} to ${end}`;
}

/** "today", "tomorrow", "in 3 days", "2 days ago" relative to `t`. */
export function fmtRelative(day: Day, t: Day = today()): string {
  const n = diffDays(t, day);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/** Hours with at most one decimal, no trailing zero, and grouped thousands: 6, 6.5, 0.3, 33,144 */
const hours = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
export const fmtHours = (h: number): string => hours.format(Math.round(h * 10) / 10);
