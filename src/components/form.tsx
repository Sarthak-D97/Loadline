"use client";

import { Check, TriangleAlert } from "lucide-react";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/actions/shared";

export function FormNote({ state }: { state: FormState }) {
  if (!state?.error && !state?.ok) return null;
  return state.error ? (
    <p role="alert" className="form-note flex items-start gap-1.5 text-sm font-medium text-redline-ink">
      <TriangleAlert size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
      {state.error}
    </p>
  ) : (
    <p role="status" className="form-note flex items-start gap-1.5 text-sm font-medium text-ink">
      <Check size={15} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden />
      {state.ok}
    </p>
  );
}

/**
 * A form bound to a server action that reports back { ok } or { error }.
 * The note renders where `noteClassName` puts it, after the children.
 */
export function ActionForm({
  action,
  children,
  className,
  noteClassName,
  resetOnOk = false,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  noteClassName?: string;
  resetOnOk?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnOk && state?.ok) ref.current?.reset();
  }, [state, resetOnOk]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      // React clears a form after its action runs, even when the server refuses it. Dispatching the
      // action ourselves keeps what the person typed, so an error never costs them their input.
      // Without JavaScript the plain `action` above still submits.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(data));
      }}
    >
      <Pending value={pending}>{children}</Pending>
      {(state?.error || state?.ok) && (
        <div className={noteClassName ?? "mt-2"}>
          <FormNote state={state} />
        </div>
      )}
    </form>
  );
}

const PendingContext = createContext(false);
const Pending = PendingContext.Provider;

export function Submit({
  children,
  className = "btn",
  name,
  value,
  disabled,
}: {
  children: ReactNode;
  className?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
}) {
  const status = useFormStatus();
  const pending = useContext(PendingContext) || status.pending;
  return (
    <button type="submit" name={name} value={value} className={className} disabled={pending || disabled} data-pending={pending}>
      {children}
    </button>
  );
}
