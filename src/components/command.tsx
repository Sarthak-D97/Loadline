"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { searchAll, type Hit } from "@/lib/actions/search";

interface Dest {
  label: string;
  group: string;
  href: string;
}

/** Jump anywhere: pages by name, and people, tasks and projects by search. Opens with Cmd or Ctrl K. */
export function CommandPalette({ destinations }: { destinations: Dest[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);
  // Known only in the browser, so it is read as an external value rather than set in an effect.
  const mod = useSyncExternalStore(() => () => {}, () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "\u2318" : "Ctrl"), () => "Ctrl");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else dialog.current?.showModal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onQuery = (value: string) => {
    setQ(value);
    setAt(0);
    clearTimeout(timer.current);
    const id = ++latest.current;
    if (value.trim().length < 2) {
      setHits([]);
      setBusy(false);
      return;
    }
    setBusy(true);
    timer.current = setTimeout(async () => {
      const found = await searchAll(value);
      if (latest.current !== id) return; // a newer keystroke superseded this one
      setHits(found);
      setBusy(false);
    }, 180);
  };

  const pages = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return destinations.filter((d) => !needle || d.label.toLowerCase().includes(needle) || d.group.toLowerCase().includes(needle)).slice(0, needle ? 6 : 40);
  }, [q, destinations]);
  const rows = [...pages.map((p) => ({ type: p.group, label: p.label, sub: "", href: p.href })), ...hits];

  const go = (href: string) => {
    dialog.current?.close();
    router.push(href);
  };

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="field flex items-center gap-2 text-left text-ink-3 hover:text-ink">
        <Search size={14} strokeWidth={1.75} aria-hidden />
        <span className="flex-1">Search or jump to</span>
        <kbd className="num rounded-xs border border-rule-strong px-1 text-xs text-ink-2">{mod} K</kbd>
      </button>
      <dialog ref={dialog} onClose={() => onQuery("")} className="overlay w-[min(36rem,calc(100vw-2rem))] p-0 backdrop:bg-ink/40" aria-label="Search and jump">
        <div className="flex items-center gap-2 border-b border-rule-strong px-3">
          <Search size={15} strokeWidth={1.75} className="text-ink-3" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setAt((i) => Math.min(rows.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setAt((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && rows[at]) {
                e.preventDefault();
                go(rows[at].href);
              }
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-activedescendant={rows[at] ? `command-${at}` : undefined}
            aria-label="Search pages, people, tasks and projects"
            placeholder="A page, a person, a task number"
            className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-3"
          />
          {busy && <span className="text-xs text-ink-3">Searching</span>}
        </div>
        <ul id="command-results" role="listbox" className="max-h-[22rem] overflow-y-auto py-1">
          {rows.length === 0 && <li className="px-3 py-3 text-sm text-ink-2">{q.trim().length < 2 ? "Type at least two characters." : busy ? "Searching." : "Nothing matches. Try a name, a task number such as PLT-208, or a page."}</li>}
          {rows.map((r, i) => (
            <li key={`${r.type}:${r.href}`} id={`command-${i}`} role="option" aria-selected={i === at}>
              <button type="button" onClick={() => go(r.href)} onMouseMove={() => setAt(i)} className={`flex w-full items-baseline gap-3 px-3 py-1.5 text-left ${i === at ? "bg-ink text-sheet" : ""}`}>
                <span className={`w-24 shrink-0 text-xs ${i === at ? "text-sheet/70" : "text-ink-3"}`}>{r.type}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.label}</span>
                {r.sub && <span className={`num shrink-0 text-xs ${i === at ? "text-sheet/70" : "text-ink-3"}`}>{r.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
