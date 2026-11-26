"use client";

import { useState } from "react";
import { createTask } from "@/lib/actions/tasks";
import { PRIORITIES, PRIORITY_LABEL } from "@/lib/types";
import { AssignPanel } from "./assign-panel";
import { ActionForm, Submit } from "./form";

export function NewTaskForm({
  units,
  projects,
  skills,
  unitId: initialUnit,
  today,
  defaultDue,
}: {
  units: { value: string; label: string }[];
  projects: { id: string; name: string }[];
  skills: { id: string; name: string; category: string }[];
  unitId: string;
  today: string;
  defaultDue: string;
}) {
  const [unitId, setUnitId] = useState(initialUnit);
  const [estimate, setEstimate] = useState("8");
  const [start, setStart] = useState("");
  const [due, setDue] = useState(defaultDue);
  const [picked, setPicked] = useState<string[]>([]);
  const categories = [...new Set(skills.map((s) => s.category))];

  return (
    <ActionForm action={createTask} className="grid items-start gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]" noteClassName="xl:col-span-2">
      <section className="panel">
        <div className="panel-head"><h2 className="panel-title">The work</h2></div>
        <div className="space-y-3 p-3.5">
          <div>
            <label className="label" htmlFor="title">Title</label>
            <input id="title" name="title" required minLength={3} maxLength={140} className="field" placeholder="What needs doing" autoFocus />
          </div>
          <div>
            <label className="label" htmlFor="description">Details</label>
            <textarea id="description" name="description" maxLength={4000} className="field" placeholder="Context, links, what done looks like" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="unitId">Team</label>
              <select id="unitId" name="unitId" className="field" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                {units.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="projectId">Project</label>
              <select id="projectId" name="projectId" className="field" defaultValue="">
                <option value="">No project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="estimate">Estimate, hours</label>
              <input id="estimate" name="estimate" type="number" required min="0.5" max="400" step="0.5" className="field num" value={estimate} onChange={(e) => setEstimate(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="priority">Priority</label>
              <select id="priority" name="priority" className="field" defaultValue="MEDIUM">
                {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="start">Start, optional</label>
              <input id="start" name="start" type="date" className="field num" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="due">Due</label>
              <input id="due" name="due" type="date" min={today} className="field num" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
          </div>
          <fieldset>
            <legend className="label">Skills it needs</legend>
            <div className="max-h-52 space-y-2 overflow-y-auto border border-rule-strong bg-sheet p-2">
              {categories.map((c) => (
                <div key={c}>
                  <p className="text-xs text-ink-3">{c}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {skills.filter((s) => s.category === c).map((s) => {
                      const on = picked.includes(s.id);
                      return (
                        <label key={s.id} className={`tag cursor-pointer ${on ? "tag-solid" : "hover:border-ink"}`}>
                          <input type="checkbox" name="skillIds" value={s.id} checked={on} className="sr-only" onChange={() => setPicked((p) => (on ? p.filter((x) => x !== s.id) : [...p, s.id].slice(0, 6)))} />
                          {s.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section className="panel min-w-0">
        <div className="panel-head">
          <h2 className="panel-title">Who should take it</h2>
          <Submit className="btn btn-plate">Create task</Submit>
        </div>
        <AssignPanel unitId={unitId} today={today} shape={{ estimate: Number(estimate) || 0, start: start || null, due: due || null, skillIds: picked }} />
      </section>
    </ActionForm>
  );
}
