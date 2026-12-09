import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { ActionForm, Submit } from "@/components/form";
import { SampleAssign } from "@/components/sample-assign";
import { Initials, Logo } from "@/components/ui";
import { demoSignIn, signIn } from "@/lib/actions/auth";
import { getMe, homeFor } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, eachDay, planningMonday } from "@/lib/dates";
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

const rise = (n: number) => ({ "--rise": n }) as CSSProperties;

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

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.2fr)_minmax(25rem,0.8fr)]">
      <section className="flex flex-col gap-8 border-b border-rule-strong p-6 lg:border-r lg:border-b-0 lg:p-10">
        <div className="rise flex items-center justify-between gap-4 max-lg:hidden" style={rise(0)}>
          <Link href="/" aria-label="Loadline home" className="no-underline">
            <Logo />
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-2 no-underline hover:text-ink">
            <ArrowLeft size={14} aria-hidden /> What Loadline does
          </Link>
        </div>
        <div className="my-auto space-y-8">
          <div>
            <h1 className="rise max-w-[18ch] text-3xl leading-[1.08] font-bold tracking-[-0.02em] lg:text-[2.75rem]" style={rise(1)}>
              Give the next task to someone with room for it.
            </h1>
            <p className="rise mt-4 max-w-[54ch] text-lg text-ink-2" style={rise(2)}>
              Loadline knows each person’s real hours after leave and holidays, and draws a new task on their week before anyone commits to it. Try it on the sample team below.
            </p>
          </div>
          <div className="rise" style={rise(3)}>
            <SampleAssign days={days} />
          </div>
        </div>
      </section>

      <section className="flex flex-col justify-center gap-9 bg-sheet p-6 max-lg:order-first max-lg:border-b max-lg:border-rule-strong lg:p-10">
        <div className="flex items-center justify-between gap-4 lg:hidden">
          <Link href="/" aria-label="Loadline home" className="no-underline">
            <Logo />
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-2 no-underline hover:text-ink">
            <ArrowLeft size={14} aria-hidden /> What Loadline does
          </Link>
        </div>
        <div className="rise mx-auto w-full max-w-sm" style={rise(2)}>
          <h2 className="text-2xl font-bold tracking-[-0.01em]">Sign in</h2>
          <p className="mt-1 text-sm text-ink-2">Use the work email your admin added you with.</p>
          <ActionForm action={signIn} className="mt-5 space-y-3.5">
            <div>
              <label className="label" htmlFor="email">Work email</label>
              <input id="email" name="email" type="email" autoComplete="username" required className="field h-10" placeholder="you@company.com" />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required className="field h-10" />
            </div>
            <Submit className="btn btn-plate h-10 w-full text-sm">Sign in</Submit>
          </ActionForm>
        </div>

        {demo && people.length > 0 && (
          <div className="rise mx-auto w-full max-w-sm" style={rise(4)}>
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-rule" aria-hidden />
              <h2 className="text-sm font-semibold text-ink-2">Or try the demo organization</h2>
              <span className="h-px flex-1 bg-rule" aria-hidden />
            </div>
            <p className="mt-2 text-sm text-ink-2">
              {org?.value ?? "The demo organization"} is synthetic demo data: {headcount} people across {centres} centres. Pick a role to open its portal.
            </p>
            <ul className="mt-3 border border-rule-strong bg-ground/40">
              {PERSONAS.map(([email, sees], i) => {
                const p = people.find((x) => x.email === email);
                if (!p) return null;
                return (
                  <li key={p.id} className="rise border-b border-rule last:border-b-0" style={rise(5 + i * 0.5)}>
                    <form action={demoSignIn}>
                      <input type="hidden" name="userId" value={p.id} />
                      <button type="submit" className="group flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-sheet focus-visible:bg-sheet">
                        <Initials name={p.name} size={30} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">
                            {ROLE_LABEL[p.role]} <span className="font-normal text-ink-3">· {p.name}</span>
                          </span>
                          <span className="block text-xs text-ink-2">{sees}</span>
                        </span>
                        <ArrowRight size={15} className="shrink-0 text-ink-3 transition-[translate,color] duration-150 group-hover:translate-x-1 group-hover:text-ink group-focus-visible:translate-x-1" aria-hidden />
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
