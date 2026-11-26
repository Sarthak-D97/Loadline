"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

/** A select that writes its value into the URL, keeping the other filters. */
export function ParamSelect({
  name,
  value,
  options,
  label,
  className = "",
  clear = [],
}: {
  name: string;
  value: string;
  options: { value: string; label: string }[];
  label: string;
  className?: string;
  /** Other params to drop when this one changes (e.g. the page number). */
  clear?: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  return (
    <label className={`inline-flex flex-col gap-0.5 ${className}`}>
      <span className="tb-label">{label}</span>
      <select
        className="field h-8 min-w-[9rem] font-semibold"
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value) next.set(name, e.target.value);
          else next.delete(name);
          for (const c of clear) next.delete(c);
          start(() => router.push(`${pathname}?${next}`));
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}
