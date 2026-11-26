import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { Panel, TitleBlock } from "@/components/ui";
import { changePassword } from "@/lib/actions/auth";
import { requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseWorkHours } from "@/lib/engine";
import { ROLE_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const me = await requireMe();
  const u = await db.user.findUniqueOrThrow({
    where: { id: me.id },
    select: { workHours: true, centre: { select: { name: true } }, manager: { select: { name: true } }, skills: { select: { level: true, skill: { select: { name: true } } }, orderBy: { level: "desc" } } },
  });
  const hours = parseWorkHours(u.workHours);
  return (
    <>
      <TitleBlock title={me.name} sub={`${me.title || ROLE_LABEL[me.role]} · ${me.email}`} stats={[{ label: "Role", value: ROLE_LABEL[me.role] }, { label: "Weekly hours", value: `${hours.reduce((s, h) => s + h, 0)}h` }]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="How Loadline sees you">
          <dl className="text-sm">
            {[
              ["Centre", u.centre?.name ?? "Not set"],
              ["Reports to", u.manager?.name ?? "Nobody on record"],
              ["Teams", me.teams.length ? me.teams.map((t) => `${t.name} ${t.share}%`).join(", ") : "None"],
              ["Working hours", ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (hours[i] ? `${d} ${hours[i]}h` : null)).filter(Boolean).join(", ")],
              ["Skills", u.skills.length ? u.skills.map((s) => `${s.skill.name} ${s.level}/5`).join(", ") : "None recorded"],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[8rem_1fr] gap-3 border-b border-rule px-3.5 py-2 last:border-b-0">
                <dt className="text-ink-3">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="border-t border-rule-strong px-3.5 py-2.5 text-sm text-ink-2">Something wrong here? Your admin can correct it under People.</p>
        </Panel>
        <Panel title="Change password">
          <ActionForm action={changePassword} resetOnOk className="max-w-sm space-y-3 p-3.5">
            <div>
              <label className="label" htmlFor="current">Current password</label>
              <input id="current" name="current" type="password" autoComplete="current-password" required className="field" />
            </div>
            <div>
              <label className="label" htmlFor="next">New password</label>
              <input id="next" name="next" type="password" autoComplete="new-password" required minLength={10} className="field" />
              <p className="mt-1 text-xs text-ink-3">At least 10 characters.</p>
            </div>
            <Submit className="btn">Change password</Submit>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
