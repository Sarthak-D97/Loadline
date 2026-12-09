"use client";

import {
  Activity, Armchair, Bell, Building2, CalendarDays, CalendarOff, CalendarRange, CheckCheck, ChartNoAxesColumn, ChevronRight, ClipboardList, Clock,
  FileSpreadsheet, FolderKanban, Handshake, Inbox, Layers, ListTodo, LogOut, Menu, Network, Scale, ScrollText, SlidersHorizontal, UserCog, Users, X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/lib/actions/auth";
import { ROLE_LABEL } from "@/lib/types";
import { CommandPalette } from "./command";
import { Initials, Logo } from "./ui";

const ICONS: Record<string, LucideIcon> = {
  inbox: Inbox, today: CalendarDays, tasks: ListTodo, time: Clock, leave: CalendarOff, load: Users, work: ClipboardList, approvals: CheckCheck,
  rebalance: Scale, projects: FolderKanban, requests: Handshake, capacity: Layers, bench: Armchair, skills: Network, pulse: Activity,
  reports: FileSpreadsheet, staffing: ChartNoAxesColumn, org: Building2, people: UserCog, calendars: CalendarRange, rules: SlidersHorizontal, bell: Bell, audit: ScrollText,
};

export interface NavGroup {
  label: string;
  items: { href: string; label: string; icon: string; badge?: number }[];
}

export function Nav({ groups, me, unread, home }: { groups: NavGroup[]; me: { name: string; role: string; title: string }; unread: number; home: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Keep the current page's entry in view if the rail ever has to scroll.
  useEffect(() => {
    document.querySelector('#nav-rail [aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  // The longest matching href wins, so /team/tasks does not also light up /team.
  const hrefs = ["/inbox", ...groups.flatMap((g) => g.items.map((i) => i.href))];
  const current = hrefs.filter((h) => pathname === h || pathname.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
  // With three or more groups the rail is taller than a laptop screen, so only the group you are in stays open.
  const collapse = groups.length > 2;

  const item = (href: string, label: string, icon: string, badge?: number) => {
    const Icon = ICONS[icon] ?? Inbox;
    return (
      <Link key={href} href={href} className="nav-item" aria-current={current === href ? "page" : undefined}>
        <Icon size={15} strokeWidth={1.75} aria-hidden />
        <span className="flex-1 truncate">{label}</span>
        {!!badge && <span className="nav-count">{badge > 99 ? "99+" : badge}</span>}
      </Link>
    );
  };

  return (
    <>
      <div className="no-print sticky top-0 z-30 flex h-12 items-center justify-between border-b border-rule-strong bg-rail px-4 lg:hidden">
        <Link href={home} aria-label="Loadline home" className="no-underline">
          <Logo />
        </Link>
        <button type="button" className="btn btn-quiet" aria-expanded={open} aria-controls="nav-rail" onClick={() => setOpen((o) => !o)}>
          {open ? <X size={16} aria-hidden /> : <Menu size={16} aria-hidden />}
          Menu
        </button>
      </div>

      <aside
        id="nav-rail"
        style={{ viewTransitionName: "rail" }}
        // Any link inside the rail closes the mobile menu.
        onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
        className={`no-print z-20 flex-col border-r border-rule-strong bg-rail max-lg:fixed max-lg:inset-x-0 max-lg:top-12 max-lg:bottom-0 lg:sticky lg:top-0 lg:flex lg:h-dvh ${open ? "flex" : "hidden"}`}
      >
        <div className="hidden h-14 shrink-0 items-center border-b border-rule-strong px-4 lg:flex">
          <Link href={home} aria-label="Loadline home" className="no-underline">
            <Logo />
          </Link>
        </div>
        {/* Search and the inbox stay put; only the groups below them scroll. */}
        <div className="flex shrink-0 flex-col gap-1 border-b border-rule px-2 py-2">
          <CommandPalette destinations={[{ label: "Inbox", group: "Go to", href: "/inbox" }, ...groups.flatMap((g) => g.items.map((i) => ({ label: i.label, group: g.label, href: i.href })))]} />
          {item("/inbox", "Inbox", "inbox", unread)}
        </div>
        <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
          {groups.map((g) => {
            const here = g.items.some((i) => i.href === current);
            const waiting = g.items.reduce((s, i) => s + (i.badge ?? 0), 0);
            return collapse ? (
              <details key={g.label} className="nav-group mb-1" open={here}>
                <summary>
                  <span>{g.label}</span>
                  <span className="flex items-center gap-1.5">
                    {!here && waiting > 0 && <span className="nav-count">{waiting}</span>}
                    <ChevronRight size={13} aria-hidden />
                  </span>
                </summary>
                {g.items.map((i) => item(i.href, i.label, i.icon, i.badge))}
              </details>
            ) : (
              <div key={g.label} className="mb-3">
                <p className="px-2 pb-1 text-xs font-semibold text-ink-3">{g.label}</p>
                {g.items.map((i) => item(i.href, i.label, i.icon, i.badge))}
              </div>
            );
          })}
        </nav>
        <div className="shrink-0 border-t border-rule-strong p-2">
          <Link href="/account" className="flex items-center gap-2 rounded-xs p-1.5 text-ink no-underline hover:bg-ink/5">
            <Initials name={me.name} size={30} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{me.name}</span>
              <span className="block truncate text-xs text-ink-3">{ROLE_LABEL[me.role]}</span>
            </span>
          </Link>
          <form action={signOut}>
            <button type="submit" className="nav-item mt-0.5 w-full">
              <LogOut size={15} strokeWidth={1.75} aria-hidden />
              Sign out
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
