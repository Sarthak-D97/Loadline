import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { Panel, TitleBlock } from "@/components/ui";
import { saveRules } from "@/lib/actions/admin";
import { requireRole } from "@/lib/auth";
import { getRules } from "@/lib/load";

export const metadata: Metadata = { title: "Alert rules" };

export default async function AdminRulesPage() {
  await requireRole("ADMIN");
  const rules = await getRules();
  const watchers = "Their manager and team leads";
  const alerts: [alert: string, when: string, who: string][] = [
    ["Person over the line", `Their load for the week is above ${rules.overloadPct}% of their capacity.`, watchers],
    ["Person with room", `Their load for the week is below ${rules.underloadPct}% of their capacity.`, watchers],
    ["Sustained overload", `They were above ${rules.overloadPct}% in each of the last ${rules.sustainedWeeks} finished weeks, by logged hours.`, watchers],
    ["Task overdue", "The due date has passed and the task is not done.", "The owner, their manager and team leads"],
    ["Task at risk", "The remaining effort does not fit in the owner's free capacity before the due date, or the task is blocked within five days of it.", "The owner's manager and team leads"],
    ["Task with no owner near its date", "Nobody owns the task and it is due within three days, or already late.", "The head of the task's unit"],
    ["Project at risk", "A quarter or more of its open tasks are overdue or at risk, with at least four open.", "The project owner"],
    ["Timesheet not submitted", "Last week's timesheet has not been handed in.", "The person"],
  ];

  return (
    <>
      <TitleBlock
        title="Alert rules"
        sub="The thresholds that decide when Loadline raises an alert. Alerts arrive in the inbox of the people named below."
        stats={[
          { label: "Overload line", value: `${rules.overloadPct}%` },
          { label: "Under-use line", value: `${rules.underloadPct}%` },
          { label: "Sustained overload", value: `${rules.sustainedWeeks} weeks` },
        ]}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
        <Panel title="Thresholds">
          <ActionForm action={saveRules} className="space-y-4 p-3.5">
            <div>
              <label className="label" htmlFor="overloadPct">Overload line, 50 to 200%</label>
              <input id="overloadPct" name="overloadPct" type="number" required min="50" max="200" step="1" defaultValue={rules.overloadPct} className="field num w-28" aria-describedby="overload-help" />
              <p id="overload-help" className="mt-1 text-sm text-ink-2">A person whose load for the week is above this share of their capacity is over the line, and their manager and team leads are told.</p>
            </div>
            <div>
              <label className="label" htmlFor="underloadPct">Under-use line, 0 to 100%, below the overload line</label>
              <input id="underloadPct" name="underloadPct" type="number" required min="0" max="100" step="1" defaultValue={rules.underloadPct} className="field num w-28" aria-describedby="underload-help" />
              <p id="underload-help" className="mt-1 text-sm text-ink-2">A person whose load for the week is below this has room, and their manager and team leads are told so work can move to them.</p>
            </div>
            <div>
              <label className="label" htmlFor="sustainedWeeks">Sustained overload, 2 to 8 weeks</label>
              <input id="sustainedWeeks" name="sustainedWeeks" type="number" required min="2" max="8" step="1" defaultValue={rules.sustainedWeeks} className="field num w-28" aria-describedby="sustained-help" />
              <p id="sustained-help" className="mt-1 text-sm text-ink-2">A person over the overload line for this many finished weeks in a row is raised to their manager and team leads as a case for moving work or adding staff.</p>
            </div>
            <Submit className="btn btn-plate">Save rules</Submit>
          </ActionForm>
        </Panel>

        <Panel title="What Loadline raises, and who is told" aside="Read only">
          <div className="overflow-x-auto">
            <table className="table min-w-[40rem]">
              <thead><tr><th>Alert</th><th>Raised when</th><th>Who is told</th></tr></thead>
              <tbody>
                {alerts.map(([alert, when, who]) => (
                  <tr key={alert}>
                    <td className="whitespace-nowrap font-semibold">{alert}</td>
                    <td className="text-ink-2">{when}</td>
                    <td>{who}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-rule px-3.5 py-2.5 text-sm text-ink-2">Each alert is raised once and cleared when the condition ends. Saving the thresholds recalculates all of them straight away.</p>
        </Panel>
      </div>
    </>
  );
}
