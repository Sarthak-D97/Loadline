import { ensureAlertsFresh } from "@/lib/alerts";
import { homeFor, requireMe } from "@/lib/auth";
import { db } from "@/lib/db";
import { Nav, type NavGroup } from "@/components/nav";
import { PageTransition } from "@/components/page-transition";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  await ensureAlertsFresh();
  const [unread, sheets, leaves, requests] = await Promise.all([
    db.notification.count({ where: { userId: me.id, readAt: null } }),
    db.timesheet.count({ where: { status: "SUBMITTED", user: { managerId: me.id } } }),
    db.leave.count({ where: { status: "PENDING", user: { managerId: me.id } } }),
    me.role === "PLANNER" || me.role === "ADMIN" ? db.resourceRequest.count({ where: { status: "OPEN" } }) : 0,
  ]);

  const groups: NavGroup[] = [];
  if (me.teams.length || me.role === "EMPLOYEE") {
    groups.push({
      label: "My work",
      items: [
        { href: "/me", label: "Today", icon: "today" },
        { href: "/me/tasks", label: "My tasks", icon: "tasks" },
        { href: "/me/timesheet", label: "Timesheet", icon: "time" },
        { href: "/me/leave", label: "Leave", icon: "leave" },
      ],
    });
  }
  const leads = me.heads.length > 0 && (me.role === "LEAD" || me.role === "MANAGER");
  if (leads || me.wide) {
    const readOnly = me.role === "EXECUTIVE";
    groups.push({
      label: me.wide ? "Organization" : me.role === "MANAGER" ? "My department" : "My team",
      items: [
        { href: "/team", label: "Load", icon: "load" },
        { href: "/team/tasks", label: "Tasks", icon: "work" },
        ...(readOnly ? [] : [{ href: "/team/approvals", label: "Approvals", icon: "approvals", badge: sheets + leaves }]),
        ...(readOnly ? [] : [{ href: "/team/rebalance", label: "Rebalance", icon: "rebalance" }]),
        { href: "/projects", label: "Projects", icon: "projects" },
        ...(leads ? [{ href: "/team/requests", label: "Requests", icon: "requests" }] : []),
        ...(leads ? [{ href: "/reports", label: "Reports", icon: "reports" }] : []),
      ],
    });
  }
  if (me.role === "PLANNER" || me.role === "ADMIN") {
    groups.push({
      label: "Planning",
      items: [
        { href: "/planner", label: "Capacity", icon: "capacity" },
        { href: "/planner/bench", label: "Bench", icon: "bench" },
        { href: "/planner/requests", label: "Requests", icon: "requests", badge: requests },
        { href: "/planner/skills", label: "Skills", icon: "skills" },
      ],
    });
  }
  if (me.wide) {
    groups.push({
      label: "Leadership",
      items: [
        { href: "/pulse", label: "Pulse", icon: "pulse" },
        { href: "/pulse/staffing", label: "Staffing cases", icon: "staffing" },
        { href: "/reports", label: "Reports", icon: "reports" },
      ],
    });
  }
  if (me.role === "ADMIN") {
    groups.push({
      label: "Admin",
      items: [
        { href: "/admin/people", label: "People", icon: "people" },
        { href: "/admin/org", label: "Organization", icon: "org" },
        { href: "/admin/calendars", label: "Calendars", icon: "calendars" },
        { href: "/admin/skills", label: "Skills list", icon: "skills" },
        { href: "/admin/rules", label: "Alert rules", icon: "rules" },
        { href: "/admin/audit", label: "Audit log", icon: "audit" },
      ],
    });
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
      <Nav groups={groups} me={{ name: me.name, role: me.role, title: me.title }} unread={unread} home={homeFor(me.role)} />
      <main className="min-w-0 px-4 py-4 lg:px-6 lg:py-5">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
