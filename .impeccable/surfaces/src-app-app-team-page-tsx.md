---
version: 1
slug: "src-app-app-team-page-tsx"
primary_target: "src/app/(app)/team/page.tsx"
related_targets: ["src/app/(app)/layout.tsx","src/app/globals.css"]
---

# Surface brief: Loadline application (all portals)

Scope: the authenticated product, every portal. Mode: Operate.

Audience and job: leads and managers deciding who takes a piece of work; employees logging their day; planners and leadership reading capacity across the organization. Used daily, on office laptops in daylight, between meetings.

Task and states: read load against capacity, assign, approve, log time. Important states: under the line, at the line, over the line, on leave, holiday, at risk, overdue, pending approval, returned.

Constraints: dense data (40+ people by 10 days) must stay scannable; nothing may depend on colour alone; desktop first, usable at phone width.

## Direction contract

THESIS: Every person is a rated structure. Work is drawn as load against a capacity line, and whatever exceeds the line is hatched red. Refuses the category arrangement of a stat-card row above charts above a table.

OWN-WORLD: Load Chart, from crane load charts, safe-working-load plates and engineering drawing sheets. Pale drafting-grey ground with a green cast, graphite ink for all load and text, 1px ruled lines, corners of 2px. Three inks only: graphite, redline red (past a limit and nothing else; there are two limits, the load line and a due date, so over capacity, overdue and at risk are red, and so are validation errors), plate yellow (the action that is yours to take and nothing else). States are printed marks: diagonal hatch for excess, grey hatch for leave and holidays, strike for done, outline for pending. One DIN-flavoured sans in regular and semi-condensed widths with tabular figures; no serif, no monospace.

STORY: The visitor sees who is over the line and who has room, understands why the system suggests a person, and acts: assign, rebalance, approve.

FIRST VIEWPORT: Left navigation rail 224px. A drawing title block spans the content top: scope, period, capacity, committed, utilization, and the primary action in yellow at its right end. Directly under it the load chart: one row per person, ten day columns, ink bars rising to a stepped capacity line, excess hatched red above it. A 320px decisions column on the right lists what needs the viewer, one action each.

FORM: Engineering load chart and drawing sheet; third on the grounded list; seed key f1b2d7a1. Signature interaction: focusing a candidate in the assignment panel redraws that person's load line with the task added, before commit. Motion: 150 to 200ms state transitions only; bars grow from the baseline once on first paint.

Raised by the declined hand: one colour, one meaning (wayfinding); states as printed marks at 1px precision (centre-rail reference); hours right-aligned with running totals against fixed capacity (j-card); one control redraws every affected cell live (variable specimen); approvals handled one at a time with the next waiting (vertical feed).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Amended at finish review: red was first written as "over the line and nothing else". The product protects two lines, capacity and deadlines, so the rule is now "past a limit". Pulse and the Tasks list place title-block figures above tables; the refusal of stat-card rows is kept by putting those figures inside the title block. The choice ping for the concept roll was skipped (telemetry off), so the seed key is recorded only here.

Unresolved: dark theme not planned for launch.
