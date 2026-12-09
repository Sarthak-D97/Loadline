import Link from "next/link";
import type { ReactNode } from "react";
import { fmtHours } from "@/lib/dates";
import { PRIORITY_LABEL, RISK_LABEL, STATUS_LABEL } from "@/lib/types";

/** The load line: a circle cut by a horizontal line, as painted on a ship's hull. */
export function Mark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <circle cx="10" cy="10" r="6.25" />
      <path d="M1 10h18" strokeLinecap="square" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <Mark />
      <span className="text-lg font-bold tracking-[-0.01em]">Loadline</span>
    </span>
  );
}

export interface Stat {
  label: string;
  value: ReactNode;
  /** `over` prints the value in redline. */
  tone?: "over";
  hint?: string;
}

/** The header of every sheet: what you are looking at, for when, and what it adds up to. */
export function TitleBlock({
  title,
  sub,
  stats = [],
  children,
}: {
  title: string;
  sub?: ReactNode;
  stats?: Stat[];
  /** Controls and the primary action, at the right end. */
  children?: ReactNode;
}) {
  return (
    <header className="tb mb-4">
      <div className="tb-cell min-w-[12rem] flex-[2_1_14rem] !justify-center">
        <h1 className="text-2xl font-bold leading-7 tracking-[-0.01em]">{title}</h1>
        {sub && <p className="text-sm text-ink-2">{sub}</p>}
      </div>
      {stats.map((s) => (
        <div key={s.label} className="tb-cell flex-[1_1_auto]" data-tip={s.hint}>
          <span className="tb-label">{s.label}</span>
          <span className={`tb-value ${s.tone === "over" ? "text-redline-ink" : ""}`}>{s.value}</span>
        </div>
      ))}
      {children && <div className="tb-cell no-print flex-[1_1_auto] !flex-row flex-wrap items-end !justify-end gap-2">{children}</div>}
    </header>
  );
}

/** Task status as a printed mark, so it reads without colour. */
export function StatusMark({ status, label = true }: { status: string; label?: boolean }) {
  const s = 11;
  const box = { x: 0.75, y: 0.75, width: s - 1.5, height: s - 1.5 };
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} className="text-ink" aria-hidden>
        {status === "BACKLOG" && <rect {...box} fill="none" stroke="currentColor" strokeWidth="1.25" strokeDasharray="2 1.6" />}
        {status === "TODO" && <rect {...box} fill="none" stroke="currentColor" strokeWidth="1.5" />}
        {status === "IN_PROGRESS" && (
          <>
            <rect {...box} fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="0.75" y="0.75" width={(s - 1.5) / 2} height={s - 1.5} fill="currentColor" />
          </>
        )}
        {status === "IN_REVIEW" && (
          <>
            <rect {...box} fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="0.75" y={s / 2 - 1.5} width={s - 1.5} height={s / 2 + 0.75} fill="currentColor" />
          </>
        )}
        {status === "BLOCKED" && (
          <>
            <rect {...box} fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d={`M2.5 2.5 ${s - 2.5} ${s - 2.5}M${s - 2.5} 2.5 2.5 ${s - 2.5}`} stroke="currentColor" strokeWidth="1.5" />
          </>
        )}
        {status === "DONE" && <rect x="0" y="0" width={s} height={s} fill="currentColor" />}
        {status === "CANCELLED" && (
          <>
            <rect {...box} fill="none" stroke="currentColor" strokeWidth="1.25" opacity="0.5" />
            <path d={`M0 ${s / 2}h${s}`} stroke="currentColor" strokeWidth="1.5" />
          </>
        )}
      </svg>
      {label ? <span className={status === "BLOCKED" ? "font-semibold" : ""}>{STATUS_LABEL[status] ?? status}</span> : <span className="sr-only">{STATUS_LABEL[status] ?? status}</span>}
    </span>
  );
}

export function RiskTag({ risk, reason }: { risk: string; reason?: string }) {
  if (risk === "OK") return null;
  return (
    <span className={`tag ${risk === "WATCH" ? "tag-ink" : "tag-over"}`} data-tip={reason}>
      {RISK_LABEL[risk]}
    </span>
  );
}

/** Priority as one to four ticks. */
export function Priority({ priority }: { priority: string }) {
  const n = { LOW: 1, MEDIUM: 2, HIGH: 3, URGENT: 4 }[priority] ?? 2;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap" data-tip={`${PRIORITY_LABEL[priority]} priority`}>
      <svg width="14" height="11" viewBox="0 0 14 11" aria-hidden className="text-ink">
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={i * 3.5} y={8 - i * 2.5} width="2.25" height={3 + i * 2.5} fill="currentColor" opacity={i < n ? 1 : 0.18} />
        ))}
      </svg>
      <span className="sr-only">{PRIORITY_LABEL[priority]} priority</span>
    </span>
  );
}

export function Pct({ value, over = 100 }: { value: number; over?: number }) {
  return <span className={`num font-semibold ${value > over ? "text-redline-ink" : ""}`}>{value > 400 ? "400+" : value}%</span>;
}

export const Hours = ({ value }: { value: number }) => <span className="num">{fmtHours(value)}h</span>;

export function Initials({ name, size = 28 }: { name: string; size?: number }) {
  const parts = name.split(" ").filter(Boolean);
  const text = ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center border border-rule-strong bg-ground font-cond font-semibold text-ink-2"
      style={{ width: size, height: size, fontSize: size * 0.42, borderRadius: 2 }}
    >
      {text}
    </span>
  );
}

export function PersonLink({ id, name, sub }: { id: string; name: string; sub?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Initials name={name} />
      <span className="min-w-0">
        <Link href={`/people/${id}`} className="block truncate font-semibold text-ink no-underline hover:underline">
          {name}
        </Link>
        {sub && <span className="block truncate text-xs text-ink-3">{sub}</span>}
      </span>
    </span>
  );
}

/** An empty state says what belongs here and how it gets here. */
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="hatch-off border border-rule-strong">
      <div className="m-3 max-w-xl bg-sheet p-4">
        <p className="font-semibold">{title}</p>
        {children && <p className="mt-1 text-sm text-ink-2">{children}</p>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

export function Panel({ title, aside, children, className = "" }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-head">
        <h2 className="panel-title">{title}</h2>
        {aside && <div className="flex max-w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-2">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** A plain share of a whole, such as tasks done out of all tasks. No limit line: nothing here can be exceeded. */
export function Meter({ value, total, height = 6 }: { value: number; total: number; height?: number }) {
  return (
    <span className="relative block w-full border border-rule-strong bg-sheet" style={{ height }} aria-hidden>
      <span className="absolute inset-y-0 left-0 bg-ink" style={{ width: `${total > 0 ? Math.min(100, (value / total) * 100) : 0}%` }} />
    </span>
  );
}

/** Horizontal beam: committed load against capacity, with anything over the line hatched. */
export function Beam({ load, capacity, added = 0, height = 10 }: { load: number; capacity: number; added?: number; height?: number }) {
  const scale = Math.max(capacity * 1.25, load + added, 1);
  const pct = (v: number) => `${(v / scale) * 100}%`;
  const within = Math.min(load, capacity);
  const addWithin = Math.max(0, Math.min(load + added, capacity) - load);
  const over = Math.max(0, load + added - capacity);
  return (
    <span className="relative block w-full border border-rule-strong bg-sheet" style={{ height }} aria-hidden>
      <span className="absolute inset-y-0 left-0 bg-ink" style={{ width: pct(within) }} />
      {addWithin > 0 && <span className="absolute inset-y-0 bg-plate" style={{ left: pct(within), width: pct(addWithin) }} />}
      {over > 0 && <span className="hatch-over absolute inset-y-0" style={{ left: pct(capacity), width: pct(over) }} />}
      <span className="absolute -inset-y-[3px] w-0 border-l-[1.5px] border-ink" style={{ left: pct(capacity) }} />
    </span>
  );
}
