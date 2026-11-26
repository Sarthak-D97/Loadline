# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS, Prisma ORM on SQLite for zero-setup local runs, switchable to Postgres for rollout. Chosen by the user from a recommendation.

## Users

Everyone in a 500 to 1,000 person organization who assigns or executes work. Six roles, each with its own portal:

- **Employee**: sees their own tasks and capacity, logs time daily, requests leave, can flag that they are overloaded.
- **Team lead**: runs one or more teams. Assigns work, approves timesheets and leave, watches the team's load.
- **Manager**: owns a department or centre. Sees roll-ups across teams, rebalances work, handles at-risk deliveries.
- **Resource planner**: looks across the whole organization. Plans capacity weeks ahead, fills cross-team staffing requests, tracks skills supply.
- **Leadership**: reads organization-wide utilization, risk and fairness, and uses it to justify staffing decisions.
- **Admin**: maintains the org structure, people, calendars, skills, alert rules and the audit trail.

The primary user is the person assigning work (lead or manager) at the moment they ask "who should take this?".

## Product Purpose

Work is assigned today through spreadsheets, chat, email and separate task tools, by whoever the manager believes is free. Nobody can see how much of a person's day is already committed, so some people are overloaded while others are under-used, and slipping deadlines are found after the damage is done.

Loadline is the single place that shows every person's real capacity (standard hours, minus approved leave and holidays, split across the teams they belong to) against everything committed to them. Success means overload is visible before work is assigned, deadlines at risk are flagged while there is still time to act, and leadership can plan staffing from measured data instead of hand-compiled reports.

## Positioning

Every person has a load line: their real capacity for each day. Every committed hour stacks against it, and the same line appears everywhere in the product. Assignment recommendations are explainable (capacity fit, skill match, track record, fairness) and every manager override is recorded with a reason.

## Operating Context

- Organization is layered: centres, departments, teams, sub-teams. People can belong to more than one team (matrix), with a share of their time in each.
- Capacity changes with leaves, public holidays (which differ by centre) and differing standard working hours.
- Expected scale: 500 to 1,000 total users, 100 to 200 concurrent.
- Origin: the NIRMAN staff hackathon problem statement "Centralized Team Workload & Task Management System" (Workforce Management / Resource Planning & Productivity). Launch target 22 November 2026.
- Launch needs both a seeded demonstration organization with one-click sign-in per role, and CSV import of real people so a pilot team can start afterwards.

## Capabilities and Constraints

Required by the problem statement:

- Workload tracking: per-person and per-team counts of assigned, active, completed and overdue tasks, with complete task history.
- Capacity calculation: available capacity from standard working hours, adjusted for approved leave and holidays; daily utilization (logged or planned hours against capacity).
- Role-based access: users see and act only on what their role allows.
- Organizational hierarchy: multiple centres, departments, nested teams, matrix reporting, multi-team membership, roll-up views at every level.
- Smart task assignment: recommend assignees from available capacity and skill match; managers review, accept or override.
- Overload and deadline alerts: flag over-utilized people and at-risk tasks or projects, and notify the relevant managers.
- Timesheet logging: daily time against tasks with edit, submit and approval workflow, feeding actual effort back into utilization.
- Reporting and dashboards: filterable dashboards and exportable reports on workload distribution, utilization, task history, timesheets and at-risk work, by person, team, centre or period.

Terminology: "load line" is a person's capacity for a day; "load" is hours committed against it; "utilization" is load divided by capacity.

Undecided: company single sign-on provider, email or chat delivery of alerts, and integrations with existing task tools.

## Brand Commitments

- Name: Loadline. The name refers to a ship's load line, the mark showing how much it can safely carry.
- It must read as a funded startup product, not a college project or a generic generated dashboard.

## Evidence on Hand

- The problem statement PDF (not in the repository).
- No real customer data, testimonials, benchmarks or pricing exist. The demonstration organization is synthetic and must be labelled as demo data wherever it could be mistaken for real.

## Product Principles

1. Capacity is the truth; counts are not. Always show work against the hours a person really has.
2. Warn before, not after. Surface overload at the moment of assignment and risk while there is still time to act.
3. Recommend, explain, then defer. The system proposes; the manager decides; the decision and its reason are kept.
4. One set of data, a view per role. Nobody sees more than their role allows, and nobody compiles a report by hand.
5. Logging time must cost seconds, or the data will be wrong.
