"use client";

import Image from "next/image";
import { Fragment, useEffect, useRef, useState } from "react";

/** The page's top bar: a rule appears under it once the page has scrolled. */
export function SiteNav({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`sticky top-0 z-40 border-b bg-ground transition-colors duration-200 ${scrolled ? "border-rule-strong" : "border-transparent"}`}>
      {children}
    </header>
  );
}

const ROLES = [
  {
    id: "employee",
    label: "Employee",
    title: "My week, against my real hours",
    points: ["Today shows my load line and what is due first", "Log time from the row, or fill the week from the plan", "Request leave; raise a load flag when it is too much"],
  },
  {
    id: "lead",
    label: "Team lead",
    title: "Who is over, who has room, what needs me",
    points: ["People by days, with the line drawn for each", "Assign with ranked, explained candidates", "Approvals one at a time, rebalance in one review"],
  },
  {
    id: "manager",
    label: "Manager",
    title: "Every team in the department at once",
    points: ["Teams roll up into one department chart", "Drill into any team or person", "Projects show health from the work inside them"],
  },
  {
    id: "planner",
    label: "Resource planner",
    title: "Eight weeks ahead, across the organization",
    points: ["Capacity by centre, department and person", "A bench of who has room, by skill", "Lend people between teams on request"],
  },
  {
    id: "leadership",
    label: "Leadership",
    title: "Measured load instead of hand-built reports",
    points: ["Utilization by centre and department over time", "Sustained overload and the override record", "Staffing cases and exports, ready to share"],
  },
  {
    id: "admin",
    label: "Admin",
    title: "The organization, set up once",
    points: ["Centres, departments, teams and sub-teams", "People by CSV, with team shares and hours", "Holidays per centre, alert rules, audit log"],
  },
] as const;

/** Six roles, one data set: pick a role to see its portal. */
export function RoleTabs() {
  const [at, setAt] = useState(1);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const role = ROLES[at];
  const move = (i: number) => {
    const n = (i + ROLES.length) % ROLES.length;
    setAt(n);
    tabs.current[n]?.focus();
  };
  return (
    <div>
      <div role="tablist" aria-label="Roles" className="flex flex-wrap gap-1 border-b border-ink pb-px">
        {ROLES.map((r, i) => (
          <button
            key={r.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            role="tab"
            id={`role-tab-${r.id}`}
            aria-selected={i === at}
            aria-controls="role-panel"
            tabIndex={i === at ? 0 : -1}
            onClick={() => setAt(i)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") move(i + 1);
              if (e.key === "ArrowLeft") move(i - 1);
            }}
            className={`relative shrink-0 rounded-[2px] px-3 py-2 text-sm sm:rounded-b-none sm:px-3.5 sm:py-2.5 font-semibold whitespace-nowrap transition-colors ${i === at ? "bg-ink text-sheet" : "text-ink-2 hover:bg-rail hover:text-ink"}`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div id="role-panel" role="tabpanel" aria-labelledby={`role-tab-${role.id}`} className="grid gap-6 pt-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-10">
        <figure className="lp-sheet relative overflow-hidden">
          {ROLES.map((r, i) => {
            const cls = `block h-auto w-full transition-[opacity,translate] duration-300 ease-[var(--ease-out-expo)] ${i === at ? "relative opacity-100" : "absolute inset-0 translate-y-2 opacity-0"}`;
            const alt = `The ${r.label} portal in Loadline, showing demo data`;
            // Desktop: captured at the panel's width. Phone: the same portal at phone width, so it stays readable.
            return (
              <Fragment key={r.id}>
                <Image src={`/landing/v2/${r.id}.webp`} alt={alt} width={878} height={549} sizes="(min-width: 1024px) 856px, 100vw" priority={i === 1} aria-hidden={i !== at} className={`${cls} max-sm:hidden`} />
                <Image src={`/landing/v2/${r.id}-phone.webp`} alt={alt} width={390} height={640} sizes="100vw" aria-hidden={i !== at} className={`${cls} sm:hidden`} />
              </Fragment>
            );
          })}
        </figure>
        <div key={role.id} className="form-note">
          <h3 className="text-xl leading-tight font-bold">{role.title}</h3>
          <ul className="mt-4 space-y-3">
            {role.points.map((p) => (
              <li key={p} className="flex gap-3 border-t border-rule pt-3 text-sm text-ink-2">
                <span aria-hidden className="mt-1.5 size-2 shrink-0 bg-ink" />
                {p}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs text-ink-3">Screens show the synthetic demo organization.</p>
        </div>
      </div>
    </div>
  );
}
