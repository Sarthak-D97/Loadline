import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { RoleTabs, SiteNav } from "@/components/landing";
import { Reveal } from "@/components/motion";
import { SampleAssign } from "@/components/sample-assign";
import { Logo, Mark } from "@/components/ui";
import { getMe, homeFor } from "@/lib/auth";
import { addDays, eachDay, planningMonday } from "@/lib/dates";

export const metadata: Metadata = {
  title: { absolute: "Loadline · See who is over the line before you assign the work" },
  description:
    "Loadline draws every person's real capacity, after leave and holidays, against everything committed to them. Assign with explained recommendations, catch deadlines at risk early, and plan staffing from measured load.",
};

const rise = (n: number) => ({ "--rise": n }) as CSSProperties;

const MANIFEST: [name: string, what: string, who: string][] = [
  ["Smart assignment", "Ranks who should take a task by free hours before the due date, skills, delivery record and fairness, and shows the effect on their week first.", "Leads, managers"],
  ["Overload and deadline alerts", "Flags people over the line, people with room, overload three weeks running, tasks that will not fit before their date and work with no owner.", "Everyone"],
  ["Timesheets", "A weekly grid that fills from the plan in one click, then submit, approve or return with a note. Logged hours feed back into the line.", "Employees, leads"],
  ["Leave with handover", "Approving leave shows which tasks will slip and who has room to cover them.", "Leads, managers"],
  ["Rebalance", "One review proposes moves of not-yet-started work from people over the line to people with room and the skill.", "Leads, managers"],
  ["Load flag", "Anyone can say their week is too much. It reaches their lead with their load chart attached.", "Employees"],
  ["Organization and matrix teams", "Centres, departments, teams and sub-teams to any depth; one person can give a share of their week to several teams.", "Admins"],
  ["Capacity planning", "Eight weeks ahead by centre, department and person, a bench of who has room, and people lent between teams.", "Resource planners"],
  ["Reports and staffing cases", "Workload, utilization, task history, timesheets and risk by unit, person and period, exported as CSV, plus a written case for each team that is short.", "Leadership"],
];

const CHANGES: [before: string, after: string][] = [
  ["Work goes to whoever the manager thinks is free.", "Work goes to the person with the hours and the skill, and the reason is on record."],
  ["Leave and holidays are remembered, or not.", "Approved leave and each centre's holidays take hours off the line automatically."],
  ["Overload is found after a deadline slips.", "A task is flagged at risk while there is still time to move it."],
  ["People in two teams are counted twice, or not at all.", "Each team sees only the share of a person's week that belongs to it."],
  ["Timesheets are filled from memory on Friday.", "The week fills from the plan; people correct it and submit."],
  ["The case for a hire is assembled by hand.", "Weeks over capacity, by how much, written up from the numbers."],
];

function Section({ id, title, lead, children, className = "" }: { id?: string; title: string; lead?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`lp-section scroll-mt-16 ${className}`}>
      <div className="lp-wrap">
        <Reveal>
          <h2 className="lp-h2 max-w-[22ch]">{title}</h2>
          {lead && <p className="mt-4 max-w-[60ch] text-lg text-ink-2">{lead}</p>}
        </Reveal>
        <div className="mt-10 lg:mt-12">{children}</div>
      </div>
    </section>
  );
}

// Images are captured at the width they are shown (2x for sharpness), so the app's 12px text stays 12px.
// `phone` is the height of the same screen captured 390 wide, shown below the sm breakpoint.
// v2/ is a new path on purpose: image caches key on the URL, so recaptures get new URLs.
function Feature({ title, body, img, alt, w, h, phone, flip = false }: { title: string; body: ReactNode; img: string; alt: string; w: number; h: number; phone?: number; flip?: boolean }) {
  return (
    <Reveal className={`grid items-center gap-8 lg:gap-14 ${flip ? "lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:[&>figure]:order-first" : "lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"}`}>
      <div>
        <h3 className="text-2xl leading-tight font-bold tracking-[-0.01em]">{title}</h3>
        <div className="mt-3 space-y-3 text-base leading-relaxed text-ink-2">{body}</div>
      </div>
      <figure className="lp-sheet">
        <Image src={img} alt={alt} width={w} height={h} sizes="(min-width: 1024px) 776px, 100vw" className={`block h-auto w-full ${phone ? "max-sm:hidden" : ""}`} />
        {phone && <Image src={img.replace(".webp", "-phone.webp")} alt={alt} width={390} height={phone} sizes="100vw" className="block h-auto w-full sm:hidden" />}
        <figcaption className="flex justify-between border-t border-ink px-3 py-1.5 text-xs text-ink-3">
          <span>{alt.split(",")[0]}</span>
          <span>Demo data</span>
        </figcaption>
      </figure>
    </Reveal>
  );
}

export default async function Landing() {
  const me = await getMe();
  const app = me ? homeFor(me.role) : null;
  const mon = planningMonday();
  const days = eachDay(mon, addDays(mon, 13));
  const primary = app ? { href: app, label: "Open Loadline" } : { href: "/login", label: "Try the demo" };

  return (
    <div className="lp">
      <SiteNav>
        <div className="lp-wrap flex h-14 items-center gap-6">
          <Link href="/" aria-label="Loadline home" className="no-underline">
            <Logo />
          </Link>
          <nav aria-label="Sections" className="hidden flex-1 items-center gap-1 md:flex">
            {[
              ["#product", "Product"],
              ["#how", "How it works"],
              ["#features", "Features"],
              ["#roles", "Roles"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="rounded-xs px-2.5 py-1.5 text-sm text-ink-2 no-underline transition-colors hover:bg-rail hover:text-ink">
                {label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {!app && (
              <Link href="/login" className="btn btn-quiet max-sm:hidden">
                Sign in
              </Link>
            )}
            <Link href={primary.href} className="btn btn-plate">
              {primary.label}
            </Link>
          </div>
        </div>
      </SiteNav>

      <main>
        {/* The mark: headline above the line, the ring centred on it, water settling underneath. */}
        <section className="lp-hero" aria-labelledby="hero-title">
          <div className="lp-wrap relative pt-12 lg:pt-20">
            <h1 id="hero-title" className="lp-display rise max-w-[13ch]" style={rise(1)}>
              See who is over the line before you assign the work.
            </h1>
          </div>

          <div className="lp-line-row" aria-hidden>
            <span className="lp-line" />
            <div className="lp-wrap relative h-0">
              <svg className="lp-ring" viewBox="0 0 200 200" fill="none">
                <defs>
                  <clipPath id="ring-clip">
                    <circle cx="100" cy="100" r="94" />
                  </clipPath>
                  <pattern id="ring-over" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                    <rect width="5" height="5" fill="var(--color-redline-wash)" />
                    <rect width="1.6" height="5" fill="var(--color-redline)" />
                  </pattern>
                </defs>
                {/* A week of load under the line: four days below it, one day over. */}
                <g clipPath="url(#ring-clip)">
                  {[
                    [34, 112],
                    [61, 106],
                    [88, 118],
                    [115, 88],
                    [142, 124],
                  ].map(([x, top], i) => (
                    <g key={x} className="lp-ring-bar" style={{ ["--i" as string]: i }}>
                      <rect x={x} y={Math.max(top, 101.5)} width="22" height={200 - Math.max(top, 101.5)} fill={i < 3 ? "var(--color-ink)" : "var(--color-planned)"} />
                      {i >= 3 && <rect x={x} y={Math.max(top, 101.5)} width="22" height="1.5" fill="var(--color-ink)" />}
                      {top < 100 && <rect x={x} y={top} width="22" height={100 - top} fill="url(#ring-over)" />}
                    </g>
                  ))}
                </g>
                <circle className="lp-ring-path" cx="100" cy="100" r="96" stroke="currentColor" strokeWidth="3" pathLength="1" />
                <text x="100" y="62" textAnchor="middle" className="lp-ring-label">Capacity</text>
              </svg>
              <span className="lp-line-tag">The load line: real hours, after leave and holidays</span>
            </div>
          </div>

          <div className="lp-below">
            <span className="lp-water" aria-hidden />
            <div className="lp-wrap relative pt-24 pb-14 md:pt-10 lg:pt-12 lg:pb-14">
              <p className="rise max-w-[50ch] text-lg leading-relaxed text-ink-2 lg:text-xl" style={rise(3)}>
                Loadline draws every person&rsquo;s real capacity against everything committed to them, for every team in the organization. Assign with explained recommendations, catch deadlines at risk while there is time, and plan staffing from measured load.
              </p>
              <div className="rise mt-7 flex flex-wrap items-center gap-3" style={rise(4)}>
                <Link href={primary.href} className="btn btn-plate h-11 px-5 text-base">
                  {primary.label} <ArrowRight size={16} aria-hidden />
                </Link>
                <a href="#product" className="btn h-11 px-5 text-base">
                  See it work
                </a>
              </div>
              <p className="rise mt-4 text-sm text-ink-3" style={rise(5)}>
                Demo organization with 128 people, 4 centres and 6 roles. No sign-up.
              </p>
            </div>
          </div>
        </section>

        <section id="product" className="lp-section scroll-mt-16">
          <div className="lp-wrap grid gap-10 xl:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] xl:items-center xl:gap-16">
            <Reveal>
              <h2 className="lp-h2">Point at a person. Watch the task land on their week.</h2>
              <p className="mt-4 max-w-[52ch] text-lg text-ink-2">
                Before anyone is given work, Loadline shows what it does to their week. A sample team of four and a twelve-hour task: two would go over the line, one is on leave, one has room.
              </p>
            </Reveal>
            <Reveal delay={120}>
              <SampleAssign days={days} />
            </Reveal>
          </div>
        </section>

        <Section
          id="how"
          title="How the line is drawn"
          lead="Most tools count tasks. Loadline counts hours, and starts from the hours a person really has."
          className="lp-band"
        >
          <Reveal className="lp-steps">
            {[
              { h: 8, label: "Working day", note: "Their standard hours for a Tuesday" },
              { op: "less", text: "half-day leave" },
              { h: 4, label: "After leave", note: "Approved leave takes its hours off" },
              { op: "times", text: "60% team share" },
              { h: 2.4, label: "This team's line", note: "A person in two teams gives each a share" },
              { op: "or", text: "on a holiday" },
              { h: 0, label: "Holiday", note: "Zero on a holiday at their centre", off: true },
            ].map((s, i) =>
              "op" in s ? (
                <p key={s.text} className="lp-op" style={{ ["--i" as string]: i }}>
                  <span className="lp-op-sign" aria-hidden>{s.op === "less" ? "−" : s.op === "times" ? "×" : "or"}</span>
                  <span>{s.text}</span>
                </p>
              ) : (
                <div key={s.label} className="lp-step" style={{ ["--i" as string]: i }}>
                  <div className={`lp-step-chart ${s.off ? "is-off" : ""}`}>
                    <span className="lp-step-line" style={{ ["--f" as string]: (8 - s.h) / 8 }} />
                  </div>
                  <p className="num mt-3 text-2xl font-bold">{s.h}h</p>
                  <p className="text-sm font-semibold">{s.label}</p>
                  <p className="mt-1 text-sm text-ink-2">{s.note}</p>
                </div>
              ),
            )}
          </Reveal>
          <Reveal className="mt-12 grid gap-8 border-t border-ink pt-8 md:grid-cols-3" delay={120}>
            {[
              ["Load", "Every open task's remaining hours are spread over the person's working days until it is due. Past days use the hours they logged."],
              ["Over the line", "Load above capacity is hatched red, so overload is visible at a glance, on every screen and for every role."],
              ["At risk", "A task is flagged when what someone owes by its due date does not fit in the hours they have left."],
            ].map(([t, b]) => (
              <div key={t}>
                <p className="font-bold">{t}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{b}</p>
              </div>
            ))}
          </Reveal>
        </Section>

        <Section id="features" title="Everything else rides below the line" lead="One tool from the moment work is assigned to the report that justifies the next hire.">
          <div className="border-t border-ink">
            {MANIFEST.map(([name, what, who], i) => (
              <Reveal key={name} delay={Math.min(i, 6) * 50} className="lp-manifest-row">
                <p className="font-bold">{name}</p>
                <p className="text-ink-2">{what}</p>
                <p className="text-sm text-ink-3 md:text-right">{who}</p>
              </Reveal>
            ))}
          </div>
        </Section>

        <section className="lp-section lp-band" aria-label="Product in detail">
          <div className="lp-wrap space-y-20 lg:space-y-28">
            <Feature
              title="Recommendations you can argue with"
              body={
                <>
                  <p>Each candidate is scored out of 100: free hours before the due date, skill match, delivery record and fairness. Every part is shown, and the task is drawn on their load line before you commit.</p>
                  <p>Pick someone else and Loadline asks why. The reason is kept, and leadership can see how often recommendations are overruled.</p>
                </>
              }
              img="/landing/assign.webp"
              alt="Smart assignment, ranked candidates for a ten-hour task"
              w={800}
              h={600}
            />
            <Feature
              flip
              title="Leave, approved with its consequences"
              body={<p>The approver sees the person&rsquo;s next two weeks with the leave taken out, which tasks will now slip, and who has room to cover them. One request at a time, with the next one waiting.</p>}
              img="/landing/v2/approvals.webp"
              alt="Approvals, a half-day leave request and its effect on the load line"
              w={776}
              h={440}
              phone={640}
            />
            <Feature
              title="Rebalance in one review"
              body={<p>When people are over the line, Loadline proposes moves of work that has not started to people with room and the skill, and shows everyone&rsquo;s load before and after. Nothing moves until a lead ticks it.</p>}
              img="/landing/v2/rebalance.webp"
              alt="Rebalance, a proposed move from an overloaded person to someone with room"
              w={776}
              h={292}
              phone={496}
            />
            <Feature
              flip
              title="The case for a hire, written from the numbers"
              body={<p>For every team that has run over capacity, Loadline writes the case: how many of the last six weeks it was over, by how much, what the next four look like, and whether a team nearby has room to lend first.</p>}
              img="/landing/v2/staffing-cases.webp"
              alt="Staffing cases, a team over capacity across ten weeks"
              w={776}
              h={460}
              phone={640}
            />
          </div>
        </section>

        <Section id="roles" title="Six roles. One set of numbers." lead="Everyone sees the same load line. Each role sees only what it should, and acts only where it is allowed.">
          <Reveal>
            <RoleTabs />
          </Reveal>
        </Section>

        <Section title="What changes on day one" className="lp-band">
          <Reveal className="lp-compare">
            <div className="lp-compare-head">
              <p>Today</p>
              <p>With Loadline</p>
            </div>
            {CHANGES.map(([a, b]) => (
              <div key={a} className="lp-compare-row">
                <p className="text-ink-2">{a}</p>
                <p className="font-semibold">{b}</p>
              </div>
            ))}
          </Reveal>
          <Reveal className="mt-14 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3" delay={100}>
            {[
              ["Access checked on the server", "Every page and every action checks the person's role and place in the organization."],
              ["A full trail", "Each task keeps its history, and configuration changes are written to an audit log."],
              ["Real organizations", "Centres with their own holidays, nested teams, and people shared between teams."],
              ["Set up from a spreadsheet", "Build the unit tree, import people from a CSV, then add holidays and skills."],
              ["Works on a phone", "Log time, approve leave and check the load from anywhere."],
              ["Reports leave as CSV", "Every report and staffing case downloads as CSV for the tools you already use."],
            ].map(([t, b]) => (
              <div key={t} className="border-t border-rule-strong pt-4">
                <p className="font-bold">{t}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-2">{b}</p>
              </div>
            ))}
          </Reveal>
        </Section>

        <section className="lp-cta" aria-labelledby="cta-title">
          <div className="lp-wrap relative py-20 lg:py-28">
            <Reveal>
              <span className="text-sheet" aria-hidden>
                <Mark size={44} />
              </span>
              <h2 id="cta-title" className="lp-h2 mt-6 max-w-[20ch] text-sheet">
                Try it on an organization of 128 people.
              </h2>
              <p className="mt-4 max-w-[52ch] text-lg text-sheet/75">
                Sign in as an employee, a team lead, a manager, a resource planner, leadership or an admin. The demo data is synthetic; nothing you do there reaches anyone.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={primary.href} className="btn btn-plate h-11 px-5 text-base">
                  {primary.label} <ArrowRight size={16} aria-hidden />
                </Link>
                {!app && (
                  <Link href="/login" className="btn h-11 border-sheet/40 bg-transparent px-5 text-base text-sheet hover:border-sheet hover:bg-sheet/10">
                    Sign in
                  </Link>
                )}
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule-strong">
        <div className="lp-wrap flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-ink-3">
          <Logo />
          <p>Built for the NIRMAN Staff Hackathon: Centralized Team Workload and Task Management.</p>
        </div>
      </footer>
    </div>
  );
}
