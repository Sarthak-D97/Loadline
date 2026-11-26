"use client";

import { useActionState, useRef } from "react";
import { setStatus } from "@/lib/actions/tasks";
import { logTime } from "@/lib/actions/time";
import { STATUS_LABEL } from "@/lib/types";
import { ActionForm, FormNote, Submit } from "./form";

/** Change a task's status from a list row. Submits as soon as a new value is picked. */
export function StatusSelect({ taskId, status, title }: { taskId: string; status: string; title: string }) {
  const [state, action, pending] = useActionState(setStatus, null);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} action={action} className="inline-block">
      <input type="hidden" name="taskId" value={taskId} />
      <select
        name="status"
        defaultValue={status}
        key={status}
        disabled={pending}
        aria-label={`Status of ${title}`}
        className="field h-7 w-[7rem] !text-xs font-semibold"
        onChange={() => ref.current?.requestSubmit()}
      >
        {["TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED", "DONE"].map((s) => (
          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
        ))}
        {!["TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED", "DONE"].includes(status) && <option value={status}>{STATUS_LABEL[status]}</option>}
      </select>
      {state?.error && <div className="mt-1 max-w-[14rem]"><FormNote state={state} /></div>}
    </form>
  );
}

/** Log hours against one task without leaving the list. */
export function QuickLog({ taskId, title }: { taskId: string; title: string }) {
  return (
    <ActionForm action={logTime} resetOnOk className="inline-block" noteClassName="mt-1 max-w-[14rem]">
      <input type="hidden" name="taskId" value={taskId} />
      <span className="inline-flex items-center gap-1">
        <input name="hours" type="number" min="0.25" max="16" step="0.25" required placeholder="0" aria-label={`Hours to log on ${title}`} className="field num h-7 w-14 !px-1.5 text-right" />
        <span className="text-xs text-ink-3">h</span>
        <Submit className="btn btn-sm">Log</Submit>
      </span>
    </ActionForm>
  );
}
