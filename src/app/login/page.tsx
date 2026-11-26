import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/form";
import { LoadCells, LoadHeader, LoadLegend, type ChartDay } from "@/components/load-chart";
import { Logo } from "@/components/ui";
import { demoSignIn, signIn } from "@/lib/actions/auth";
import { getMe, homeFor } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, eachDay, isWeekend, planningMonday, today as getToday } from "@/lib/dates";
import { ROLE_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Sign in" };

const PERSONAS: [email: string, sees: string][] = [
  ["arjun.nair@meridian.demo", "Own tasks, timesheet and leave"],
  ["meera.joshi@meridian.demo", "Runs the Platform team: assign, approve, rebalance"],
  ["rohan.kapoor@meridian.demo", "Technology department across three teams"],
  ["nandini.iyer@meridian.demo", "Capacity, bench and requests for the whole organization"],
  ["vikram.rao@meridian.demo", "Pulse, reports and staffing cases"],
  ["asha.menon@meridian.demo", "People, structure, calendars and rules"],
];

// A sample team for the picture on this page. Hours per working day; capacity is 8 unless noted.
const SAMPLE: { name: string; hours: number[]; off?: Record<number, "L" | "H"> }[] = [
  { name: "Kabir", hours: [8, 9, 8.5, 10.5, 11, 10, 0, 11.5, 10, 9.5] },
  { name: "Arjun", hours: [7, 7.5, 8, 7, 6.5, 7.5, 0, 7, 6.5, 7] },
  { name: "Sahil", hours: [6.5, 7, 7, 6, 7, 11, 0, 0, 0, 0], off: { 7: "L", 8: "L", 9: "L" } },
  { name: "Tanvi", hours: [7, 6.5, 7, 3, 2.5, 2, 0, 2.5, 2, 3] },
];

function sampleDays(row: (typeof SAMPLE)[number], days: string[]): ChartDay[] {
  let w = -1;
  return days.map((day) => {
    if (isWeekend(day)) return { day, capacity: 0, load: 0, logged: 0, leave: null, holiday: false };
    w++;
    const holiday = w === 6;
    const leave = row.off?.[w] === "L" ? ("full" as const) : null;
    const load = row.hours[w] ?? 0;
    return { day, capacity: holiday || leave ? 0 : 8, load, logged: load, leave, holiday };
  });
}

export default async function LoginPage() {
  const me = await getMe();
  if (me) redirect(homeFor(me.role));

  const demo = process.env.DEMO_MODE === "true";
  const people = demo
    ? await db.user.findMany({ where: { email: { in: PERSONAS.map((p) => p[0]) }, active: true }, select: { id: true, name: true, email: true, role: true, title: true } })
    : [];
  const [headcount, centres, org] = demo
    ? await Promise.all([db.user.count({ where: { active: true } }), db.orgUnit.count({ where: { type: "CENTRE" } }), db.setting.findUnique({ where: { key: "org.name" } })])
    : [0, 0, null];
  const mon = planningMonday();
  const days = eachDay(mon, addDays(mon, 13));
  const today = addDays(mon, 3) > getToday() ? addDays(mon, 3) : getToday();

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.15fr)_minmax(24rem,0.85fr)]">
      <section className="flex flex-col justify-between gap-10 border-b border-rule-strong p-6 lg:border-r lg:border-b-0 lg:p-10">
        <Logo />
        <div>
          <h1 className="max-w-[18ch] text-3xl font-bold leading-[1.1] tracking-[-0.02em] lg:text-[2.75rem]">See who is over the line before you assign the work.</h1>
          <p className="mt-4 max-w-[52ch] text-lg text-ink-2">
            Every person has a load line: their real hours, after leave and holidays. Loadline draws everything committed to them against it, for every team in the organization.
          </p>
        </div>

        <figure className="max-w-3xl">
          {[
            { span: days.slice(0, 7), show: "sm:hidden", caption: "Sample team, one week" },
            { span: days, show: "max-sm:hidden", caption: "Sample team, two weeks" },
          ].map(({ span, show, caption }) => (
            <div key={caption} className={show}>
              <div className="border border-ink bg-sheet">
                <div className="grid grid-cols-[4rem_minmax(0,1fr)] border-b border-ink">
                  <div />
                  <LoadHeader days={span} today={today} />
                </div>
                {SAMPLE.map((row) => (
                  <div key={row.name} className="grid grid-cols-[4rem_minmax(0,1fr)] border-b border-rule last:border-b-0">
                    <div className="flex items-center px-3 text-sm font-semibold">{row.name}</div>
                    <LoadCells days={sampleDays(row, days).slice(0, span.length)} today={today} />
                  </div>
                ))}
              </div>
              <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <LoadLegend />
                <span className="text-xs text-ink-3">{caption}</span>
              </figcaption>
            </div>
          ))}
        </figure>
      </section>

      <section className="flex flex-col justify-center gap-8 bg-sheet p-6 lg:p-10">
        <div className="mx-auto w-full max-w-sm">
          <h2 className="text-xl font-bold">Sign in</h2>
          <ActionForm action={signIn} className="mt-4 space-y-3">
            <div>
              <label className="label" htmlFor="email">Work email</label>
              <input id="email" name="email" type="email" autoComplete="username" required className="field" placeholder="you@company.com" />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
            </div>
            <Submit className="btn btn-plate w-full">Sign in</Submit>
          </ActionForm>
        </div>

        {demo && people.length > 0 && (
          <div className="mx-auto w-full max-w-sm">
            <h2 className="text-base font-bold">Or walk through the demo organization</h2>
            <p className="mt-1 text-sm text-ink-2">{org?.value ?? "The demo organization"} is synthetic demo data: {headcount} people across {centres} centres. Pick a role to see its portal.</p>
            <ul className="mt-3 border border-rule-strong">
              {PERSONAS.map(([email, sees]) => {
                const p = people.find((x) => x.email === email);
                if (!p) return null;
                return (
                  <li key={p.id} className="border-b border-rule last:border-b-0">
                    <form action={demoSignIn}>
                      <input type="hidden" name="userId" value={p.id} />
                      <button type="submit" className="group flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-ground">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">
                            {ROLE_LABEL[p.role]} <span className="font-normal text-ink-3">· {p.name}</span>
                          </span>
                          <span className="block truncate text-xs text-ink-2">{sees}</span>
                        </span>
                        <ArrowRight size={15} className="shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
