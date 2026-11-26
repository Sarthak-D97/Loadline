import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LoadTable } from "@/components/load-table";
import { Empty, Panel, TitleBlock } from "@/components/ui";
import { requireMe } from "@/lib/auth";
import { addDays, fmtHours, fmtRange } from "@/lib/dates";
import { staffingCases } from "@/lib/reports";

export const metadata: Metadata = { title: "Staffing cases" };

export default async function StaffingPage() {
  const me = await requireMe();
  if (!me.wide) notFound();

  const { today, mondays, overPct, teams } = await staffingCases();
  const cases = teams.filter((t) => t.qualifies);
  // A sub-team's hours are already inside its parent team's, so a case nested under another case is not added twice.
  const hoursOver = cases.filter((c) => !cases.some((o) => o.id !== c.id && c.path.startsWith(o.path))).reduce((s, c) => s + c.overTotal, 0);

  return (
    <>
      <TitleBlock
        title="Staffing cases"
        sub={`Evidence for a hire or a move of people · six weeks logged and four planned, ${fmtRange(mondays[0], addDays(mondays[mondays.length - 1], 6))}`}
        stats={[
          { label: "Teams with a case", value: cases.length, tone: cases.length ? "over" : undefined },
          { label: "Teams checked", value: teams.length },
          { label: "Over, last six weeks", value: `${fmtHours(Math.round(hoursOver))}h`, tone: hoursOver > 0 ? "over" : undefined, hint: "Logged hours above capacity, added up across the teams with a case" },
        ]}
      >
        <a href="/api/export/staffing" download className="btn btn-plate">Export CSV</a>
      </TitleBlock>

      {cases.length === 0 ? (
        <Empty title="No team needs a staffing case">
          A team appears here when it was over capacity in at least three of the last six weeks, or when its next four weeks are planned above 100%. {teams.length} teams were checked.
        </Empty>
      ) : (
        <div className="space-y-4">
          {cases.map((c) => (
            <Panel key={c.id} title={c.name} aside={<span>{c.department} · {c.centre}</span>} className="break-inside-avoid">
              <p className="max-w-3xl px-3.5 py-3 text-sm">{c.summary}</p>
              <div className="border-t border-rule">
                <LoadTable rows={[c.row]} days={mondays} today={today} overPct={overPct} weeks nameLabel="Team" />
              </div>
              <div className="border-t border-rule">
                <p className="max-w-3xl px-3.5 py-3 text-sm">
                  <span className="font-semibold">What would help: </span>
                  {c.help}
                </p>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}
