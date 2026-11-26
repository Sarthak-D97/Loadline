# Loadline: product specification

Centralized team workload and task management. Source: NIRMAN staff hackathon problem statement. Launch target: 22 November 2026.

Status tags used below: **L** = in the launch build, **N** = next (first month after launch), **R** = roadmap.

---

## 1. The problem, in one paragraph

Work is handed out through spreadsheets, chat and email by whoever the manager believes is free. Nobody can see how much of a person's day is already committed, so some people carry too much while others wait for work, and slipping deadlines surface after the damage is done. Leave, holidays and different working hours are ignored at the moment of assignment. Time is not logged consistently, so utilization cannot be measured and staffing decisions cannot be justified.

## 2. Market scan

What the existing products do, where they stop, and what Loadline takes from each. Feature notes come from vendor documentation and comparison reviews; several comparison articles are written by competitors, so treat rankings as indicative.

| Product | What it is best at | Where it stops for this problem | What Loadline takes |
|---|---|---|---|
| **Float** | Fast visual people schedule; time off, regional public holidays and custom working hours all reduce capacity on the same view | Scheduling is manual drag-and-drop; no explained recommendation; weak org hierarchy | Leave, holidays and working hours changing capacity on the one shared view |
| **Resource Guru** | Clash prevention: an overbooking is stopped at the moment of booking and can go to a waiting list | Small-team tool; no task history, no approval-grade timesheets | The overbooking guard at the moment of assignment |
| **Runn** | Forecasting: placeholders, tentative projects, what-if scenarios, utilization charts | Built for billable agencies; task-level work lives elsewhere | Forward capacity view by week; scenarios go on the roadmap |
| **Kantata, Hub Planner, Saviom** | Resource request workflow: a project lead asks for a skill, a resource manager fills it; skills-based matching | Heavy, expensive, long implementation | Cross-team resource requests and a skills inventory |
| **Productive** | Ties resourcing to budgets and margins | Finance-first; irrelevant for internal operations teams | Nothing for launch |
| **Teamwork** | AI smart scheduler that proposes people for work | Recommendation is not explained; client-services focus | Recommendations, but explained and overridable with a recorded reason |
| **Asana** | Workload view that spreads effort across a task's dates; portfolios and status roll-ups | Capacity is a single flat number per person; leave is not native | Even spreading of remaining effort across working days; project health roll-up |
| **monday.com** | Colour-coded capacity bars that make overload obvious without reading numbers | Granular per-person capacity is tier-gated; hierarchy is shallow | Overload legible at a glance |
| **ClickUp** | Deepest feature set: workload, capacity limits, timesheets with approval | Complexity is its most common complaint | Timesheet submit and approve cycle, kept to one screen |
| **Wrike** | Cross-project capacity with job roles and effort | Complex setup and administration | Effort-based (hours), not count-based, workload |
| **Tempo (Jira)** | Timesheets with approval periods | Only inside Jira | Weekly period, submit, approve or return |
| **Motion, Reclaim** | Predict a deadline will be missed before it happens by placing work on a real calendar | Personal productivity, not org-level | Deadline risk computed from remaining effort against real free capacity |
| **Linear** | Speed: keyboard-first, command palette, triage inbox | No capacity model at all | Command palette and a single decisions inbox |
| **Keka, Darwinbox** | Leave and attendance the way Indian organizations run them | Workload is not their job | Leave request and approval that feeds capacity directly |

### Gaps nobody closes well

1. **Matrix organizations.** Most tools give a person one team and one flat capacity number. Real people split time across teams.
2. **Explainability.** AI assignment exists, but none shows why a person was chosen or keeps a record when a manager overrules it.
3. **The employee's voice.** Every tool reports on employees; none lets an employee say "I am over the line" in a way that reaches the right manager with the evidence attached.
4. **Timesheet adoption.** Review sites repeatedly name poor time-entry interfaces as the reason data goes bad. If logging costs more than seconds, utilization is fiction.
5. **Fairness.** Utilization averages hide uneven distribution. Nobody measures how evenly a team's load is spread.
6. **The staffing argument.** Leaders still compile the case for a hire by hand.

## 3. What makes Loadline different

- **The load line.** Each person's real capacity for each day is one line: standard hours, minus approved leave and holidays, multiplied by their share in each team. Every committed hour is drawn against it. The same picture is used in every portal.
- **Explained recommendations.** Each suggested assignee shows its four reasons (free capacity before the due date, skill match, on-time track record, fairness) and what the assignment would do to their load line before the manager commits.
- **Override ledger.** When a manager picks someone other than the recommendation, a short reason is required and stored. Leadership can see how often recommendations are overruled and why.
- **Load flag.** An employee can raise a flag on their own week. It reaches their lead with their load chart attached and stays open until someone acts.
- **Leave-aware handover.** Approving leave shows the approver which of that person's tasks will slip and who could cover.
- **Rebalance.** One action proposes a set of moves from people over the line to people with room and the right skills. The manager reviews the moves before any are applied.
- **Fairness index.** How evenly load is spread across a team, reported next to utilization. The screens label it "Evenness".
- **Staffing case.** A generated, exportable summary: this team has been over capacity for N of the last M weeks, by this much, in these skills.
- **Log as planned.** A week's timesheet can be filled from the plan in one action, then corrected.

## 4. Roles and portals

One application, six portals. A person sees the portal for their role plus "My work", because leads and managers also do tasks and log time.

| Role | Sees | Can do |
|---|---|---|
| **Employee** | Own tasks, own load, own timesheets and leave | Update task status, log time, submit timesheet, request leave, raise a load flag |
| **Team lead** | Teams they lead | Create and assign tasks, approve timesheets and leave for the team, rebalance within the team, request people from other teams |
| **Manager** | Their department or centre and everything under it | Everything a lead can do, across all their teams; act on at-risk projects |
| **Resource planner** | Whole organization | Assign and reallocate anywhere, fill resource requests, maintain skills |
| **Leadership** | Whole organization, read-only | Read dashboards and reports, export, generate staffing cases |
| **Admin** | Whole organization and configuration | Manage org structure, people, roles, calendars, skills, alert rules; read the audit log |

### Screens per portal

**My work (everyone)**
- **Today** (L): this week's load chart for me, what is due today and this week, one-tap time logging, my alerts.
- **My tasks** (L): everything assigned to me, grouped by status, with hours.
- **Timesheet** (L): week grid of tasks by days; fill from plan; submit; see approval state and returned notes.
- **Leave** (L): request leave, see status, see my centre's holidays.
- **Inbox** (L): alerts and decisions addressed to me.

**Team (lead, manager)**
- **Team load** (L): people by days load chart for the next two weeks, with the decisions that need me beside it.
- **Tasks** (L): every task in my scope; filter by status, person, project, risk; create task with smart assignment.
- **Approvals** (L): timesheets and leave requests waiting for me, handled one at a time.
- **Rebalance** (L): proposed moves from overloaded to available people.
- **Projects** (L): project list with health (on track, watch, at risk), progress and hours.
- **Person profile** (L): capacity, skills, current tasks, utilization history, task history.
- **Requests** (L): ask another team for a person or skill; see answers.

**Planner (resource planner)**
- **Capacity** (L): organization load by week, eight weeks ahead, rolled up by centre, department and team.
- **Bench** (L): who has room, by skill.
- **Requests** (L): resource requests to fill.
- **Skills** (L): people by skills matrix; supply against demand from open work.
- **Scenarios** (R): what-if plans with placeholder people and tentative projects.

**Leadership**
- **Pulse** (L): utilization by centre and department, people over and under the line, at-risk projects, fairness, eight-week trend.
- **Reports** (L): workload distribution, utilization, task history, timesheets, at-risk work; filter by person, team, centre and period; export CSV.
- **Staffing cases** (L): generated evidence for hire or reallocation decisions.

**Admin**
- **Organization** (L): the unit tree (centres, departments, teams, sub-teams) with heads.
- **People** (L): directory, roles, working hours, team memberships and shares; CSV import.
- **Calendars** (L): public holidays per centre.
- **Skills** (L): the skills list.
- **Alert rules** (L): thresholds for overload, under-use and deadline risk.
- **Audit log** (L): who changed what, when.
- **Integrations** (R): single sign-on, chat and email alerts, calendar sync, task-tool import.

## 5. Feature catalogue

### 5.1 Workload tracking
- Per-person and per-team counts: assigned, active, completed, overdue (L)
- Complete task history: every status change, reassignment, estimate change and comment, with actor and time (L)
- Past workload: logged hours by week, per person and unit (L)
- Task dependencies and recurring tasks (N)

### 5.2 Capacity
- Standard working hours per person, per weekday (L)
- Public holidays per centre (L)
- Approved leave, including half days (L)
- Team share: a person in two teams gives each team a percentage of their capacity (L)
- Daily utilization: logged hours for past days, planned hours for today and future, against capacity (L)
- Meetings from the calendar reducing capacity (R)

### 5.3 Tasks and projects
- Task: title, description, project, team, assignee, status, priority, estimate in hours, start and due dates, required skills (L)
- Statuses: backlog, to do, in progress, in review, blocked, done, cancelled (L)
- Projects with owner, dates and health roll-up (L)
- Comments on tasks (L)
- Board view (N), attachments (N), templates (R)

### 5.4 Smart assignment
- Ranked candidates from the task's team, with an option to look across the department (L)
- Score from four parts: capacity fit 45%, skill match 35%, track record 10%, fairness 10% (L)
- Each part shown and explained; leave inside the task window called out (L)
- Live preview of the assignee's load line before committing (L)
- Accept, pick another with a reason, or assign manually (L)
- Overbooking guard: warning with alternatives when an assignment would put someone over the line (L)
- Estimates suggested from similar past tasks (R)

### 5.5 Alerts
- Person over the line (default: above 100% for the week) (L)
- Person under-used (default: below 50% for the week) (L)
- Task overdue; task at risk (remaining effort does not fit in free capacity before the due date; blocked near the deadline; unassigned near the deadline; assignee on leave for most of the window) (L)
- Project at risk (share of at-risk or overdue tasks) (L)
- Timesheet not submitted (L)
- Sustained overload: over the line three weeks running (L)
- Delivered in the in-app inbox (L); by email or chat (N)

### 5.6 Leave
- Request (full or half day, type, reason), approve or reject with a note, cancel (L)
- Handover hint on approval: tasks that will slip and who can cover (L)
- Balances and accrual policy (R: belongs to the HR system)

### 5.7 Timesheets
- Daily time against tasks, plus non-task time (meetings, admin, support) (L)
- Weekly grid, edit until submitted, submit the week, approve or return with a note (L)
- Fill from plan (L)
- Logged hours replace planned hours in past-day utilization and reduce remaining effort (L)
- Reminder when a week is not submitted (L)

### 5.8 Organization
- One tree of units: organization, centre, department, team, sub-team, any depth (L)
- Each unit has a head; a person reports to a primary manager and, through team membership, to each team's lead (matrix) (L)
- Roll-ups at every level (L)

### 5.9 Reports
- Workload distribution, utilization, task history, timesheets, at-risk work (L)
- Filters: unit, person, period (L)
- CSV export for every report (L); print-ready layout (L)
- Scheduled email delivery (N)

### 5.10 Platform
- Email and password sign-in; one-click demo sign-in per role on the demo organization (L)
- Role-based access enforced on the server for every read and write (L)
- Audit log of configuration and assignment changes (L)
- Command palette for navigation and search (L)
- Company single sign-on (N)

## 6. The rules behind the numbers

**Capacity for a person on a day** = working hours for that weekday; zero on a holiday for their centre; reduced by approved leave (a full day removes all, a half day removes half). A team's view of that person multiplies by their share in the team.

**Planned load.** Each open task's remaining effort (estimate minus logged hours) is spread evenly over the assignee's working days from today (or the start date, if later) to the due date. An overdue task's remaining effort lands on today.

**Utilization** = load divided by capacity. Past days use logged hours; today and future days use planned hours.

**Task risk.**
- *Overdue*: due date passed and not done.
- *At risk*: any of: its remaining effort is larger than the assignee's capacity before the due date; everything the assignee owes on or before that date adds up to more than their capacity until then (earliest due first, so this is the task that slips); it is blocked and due within five days; it has no owner and is due within three days. Leave and holidays inside the window reduce the capacity and are named in the reason.
- *Watch*: the work owed by the due date is 90% or more of the capacity until then.

**Recommendation score** (0 to 100) = 45 × capacity fit + 35 × skill match + 10 × on-time rate + 10 × fairness.
- *Capacity fit*: free hours before the due date against the task's estimate, capped at 1.
- *Skill match*: average of the person's level in each required skill, out of 5; 1 when the task needs no skills.
- *On-time rate*: share of their completed tasks finished by the due date.
- *Fairness*: higher for people below the team's average load.

**Fairness index** for a team = 1 minus the Gini coefficient of its members' utilization. 1.0 means perfectly even.

## 7. User flows

### 7.1 Assign a task (lead or manager)
1. Open **Tasks**, choose **New task**.
2. Enter title, project, estimate, due date and required skills.
3. Loadline ranks candidates. Each shows free hours before the due date, skill levels, on-time rate, any leave in the window, and a score.
4. Move over a candidate: their load line redraws with this task added. If it crosses the line, the excess is hatched and alternatives are offered.
5. Accept the top recommendation, or choose another and give a reason.
6. The task is created, the assignee is notified, the history records the recommendation, the choice and any reason.

### 7.2 An employee's day
1. Sign in to **Today**: my week against my load line, tasks due today first.
2. Start a task: status moves to in progress.
3. Log time against it from the same row.
4. Finish: mark done. Remaining effort drops out of my load.
5. If the week is over the line, raise a **load flag** with a note. My lead gets it in their inbox with my chart.

### 7.3 Timesheet week
1. Open **Timesheet**. Rows are my tasks, columns are the days.
2. Choose **Fill from plan** or type hours per cell. Add non-task time if needed.
3. **Submit week**. The sheet locks.
4. My lead opens **Approvals**, reviews the week against capacity, approves or returns it with a note.
5. If returned, it unlocks with the note shown; I correct and resubmit.

### 7.4 Leave
1. Employee requests dates, type and reason.
2. The approver sees the request with a handover hint: which tasks fall in the window and whether they still fit.
3. Approve or reject with a note. On approval, capacity for those days drops to zero and any newly at-risk tasks raise alerts.

### 7.5 Overload to rebalance
1. An over-the-line alert arrives in the lead's inbox.
2. **Rebalance** lists proposed moves: task, from whom, to whom, and each person's utilization before and after.
3. The lead ticks the moves to apply. Each becomes a reassignment in the task history, and both people are notified.

### 7.6 Borrow a person (matrix)
1. A lead with no capacity in a skill opens **Requests** and asks for a skill, hours and dates.
2. The resource planner sees it under **Planner, Requests**, with people on the bench who match.
3. The planner proposes a person or declines with a note. On acceptance the person is available for assignment in the requesting team for those dates.

### 7.7 Leadership staffing case
1. Open **Pulse**. Departments are ordered by utilization, with weeks over the line marked.
2. Open a unit to see who is over, which skills are short, and the eight-week trend.
3. **Staffing case** produces the summary with numbers, ready to export.

### 7.8 Admin onboarding
1. Build the unit tree under **Organization** and set heads.
2. Import people by CSV (name, email, role, centre, team, share, weekly hours) or add them one at a time.
3. Add holidays per centre and the skills list.
4. Adjust alert thresholds if the defaults do not fit.

## 8. Build phases

| Phase | Contents |
|---|---|
| **0** | Research, this specification, design direction |
| **1 Foundation** | App scaffold, data model, seeded demo organization, sign-in, role scopes, capacity engine with tests, app shell and components |
| **2 Core loop** | My work (Today, Tasks, Timesheet, Leave, Inbox); Team (Load, Tasks, smart assignment, Approvals, Person profile) |
| **3 Oversight** | Alerts engine, Rebalance, Projects, Requests, Planner (Capacity, Bench, Skills), Leadership (Pulse, Reports with export, Staffing cases) |
| **4 Administration** | Organization, People with CSV import, Calendars, Skills, Alert rules, Audit log |
| **5 Finish** | Browser verification on desktop and mobile widths, design review, design system record |

## 9. Build status

Everything tagged **L** above is built. How it was checked:

- Capacity engine: unit tests for capacity, load spreading, risk, recommendation, fairness and rebalance (`npm test`).
- Every page, for all six roles, at 1440 and 390 pixels wide: loads without errors or sideways scrolling.
- Role restrictions: pages outside a role show the not-found sheet; exports outside a role's scope are refused.
- Write paths driven through the interface: create and assign a task, overrule a recommendation with a reason, change status, comment, approve and return, rebalance, request and lend a person, request leave, raise a load flag, save and submit a timesheet, add a holiday, import people by CSV (including refused files).

Two launch items are lighter than their name suggests: reports print through the browser's print dialog with controls hidden, not through a designed print layout; and alerts are recomputed for the whole organization at once, which is fine at this size and marked in the code for when it is not.

## 10. Deliberately not in the launch build

Single sign-on, email and chat alert delivery, calendar sync, what-if scenarios, imports from other task tools, task dependencies, recurring tasks, leave balances, native mobile apps, cost or billing rates. Each is listed above with its tag.
