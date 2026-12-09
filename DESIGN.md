---
name: Loadline
description: Every person's real capacity drawn against everything committed to them, as one load chart.
colors:
  ink: "#18211d"
  ink-2: "#47524c"
  ink-3: "#5f6963"
  redline: "#d63a1f"
  redline-ink: "#b42a12"
  redline-wash: "#fbe9e4"
  plate: "#f2c200"
  plate-deep: "#dcae00"
  plate-wash: "#fbf2cc"
  ground: "#f3f4ef"
  sheet: "#fbfbf8"
  rail: "#e8eae3"
  rule: "#cdd1c7"
  rule-strong: "#8f968c"
  planned: "#b7bdb3"
typography:
  display:
    fontFamily: "Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: "1.75rem"
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: "1.3125rem"
  body:
    fontFamily: "Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: "1.125rem"
  label:
    fontFamily: "Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: "1rem"
  display-landing:
    fontFamily: "Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 6.2vw, 5.25rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.035em"
  headline-landing:
    fontFamily: "Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.875rem, 3.6vw, 3rem)"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.028em"
  figure:
    fontFamily: "Sofia Sans Semi Condensed, Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 600
    lineHeight: "1.5rem"
    fontFeature: "tnum"
  num:
    fontFamily: "Sofia Sans Semi Condensed, Sofia Sans, ui-sans-serif, system-ui, sans-serif"
    fontFeature: "tnum"
    letterSpacing: "0.005em"
rounded:
  xs: "2px"
  sm: "2px"
  md: "3px"
spacing:
  "2": "0.5rem"
  "2.5": "0.625rem"
  "3.5": "0.875rem"
  "4": "1rem"
components:
  button:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xs}"
    padding: "0 0.75rem"
    height: "2rem"
  button-hover:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
  button-disabled:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink-3}"
  button-plate:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xs}"
    padding: "0 0.75rem"
    height: "2rem"
  button-plate-hover:
    backgroundColor: "{colors.plate-deep}"
    textColor: "{colors.ink}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
  button-quiet-hover:
    backgroundColor: "{colors.rail}"
  button-danger:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.redline-ink}"
  button-danger-hover:
    backgroundColor: "{colors.redline-wash}"
    textColor: "{colors.redline-ink}"
  button-sm:
    padding: "0 0.5rem"
    height: "1.625rem"
  field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xs}"
    padding: "0 0.625rem"
    height: "2rem"
  tag:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "0 0.375rem"
    height: "1.25rem"
  tag-over:
    backgroundColor: "{colors.redline-wash}"
    textColor: "{colors.redline-ink}"
  tag-ink:
    textColor: "{colors.ink}"
  tag-watch:
    textColor: "{colors.ink}"
  tag-solid:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
  nav-item:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.xs}"
    padding: "0 0.5rem"
    height: "1.875rem"
  nav-item-current:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
  title-block:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    padding: "0.625rem 0.875rem"
  panel:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
  overlay:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.md}"
---

# Design System: Loadline

## Overview

**Creative North Star: "The Load Chart"**

Loadline is drawn like a crane load chart on an engineering drawing sheet. Every person is a rated structure: their hours are bars rising from a baseline to a capacity line, and whatever goes above that line is hatched red. The page is pale drafting film with a slight green cast, ruled in 1px lines, printed in graphite. Nothing floats, nothing glows, and nothing is coloured unless the colour carries one fixed meaning.

The system is dense on purpose. It is read on office laptops in daylight, between meetings, by someone deciding who takes a piece of work. Forty people by ten days has to stay scannable, so states are printed marks (hatch, fill, outline, strike) that still read without colour, numbers sit in a condensed tabular width so columns line up, and each page states its totals once, in its header.

The arrangement of a row of stat cards above charts above a table is refused. Summary figures live inside the title block at the top of the sheet, and the load chart follows directly under it.

**Key Characteristics:**
- Three inks only: graphite, redline, plate yellow.
- One chart object, the load chart, repeated at every scale.
- A title block opens every page and holds every summary number.
- States are printed marks, never colour alone.
- One type family in two widths, on a fixed rem scale.
- 1px rules, square sheets, 2px corners on controls, flat surfaces.
- Motion settles and never performs: things arrive with one deceleration and leave faster, and no figure ever animates through false values.

## Colors

Three inks on drafting film: graphite carries all load and all text, redline marks anything past a limit, plate yellow marks the action that is the viewer's to take.

### Primary
- **Graphite** (`ink`): all body text, logged hours, the capacity line, the border of the title block, focus outlines, the current navigation item, counts.
- **Graphite 2** (`ink-2`): secondary text, tag text, field hover borders, the dashed pending outline.
- **Graphite 3** (`ink-3`): labels, column headings, placeholders, captions, the top edge of planned bars.

### Secondary
- **Redline** (`redline`): the hatch lines of excess load above the capacity line.
- **Redline Ink** (`redline-ink`): red text and red borders. Darker than the hatch so it holds up at text sizes on the sheet.
- **Redline Wash** (`redline-wash`): the ground behind red hatch, the fill of an over-limit tag, the fill of an over-limit notice.

### Tertiary
- **Plate Yellow** (`plate`): the fill of an action that is the viewer's to take, and the fill of a proposed assignment drawn on a load line before it is committed.
- **Plate Deep** (`plate-deep`): hover on the yellow action.
- **Plate Wash** (`plate-wash`): the row the viewer has currently chosen, such as the picked candidate or the open item in a queue.

### Neutral
- **Drafting Film** (`ground`): the page background, and the fill of disabled controls.
- **Sheet** (`sheet`): the surface of title blocks, panels, fields, buttons and overlays.
- **Rail** (`rail`): the navigation rail, weekend columns in the chart, quiet button hover.
- **Rule** (`rule`): row dividers, day column lines, the grey hatch for time nobody can work.
- **Strong Rule** (`rule-strong`): panel borders, control borders, Monday column lines, the side of a pinned column.
- **Planned Grey** (`planned`): planned hours that have not been logged yet.

Pure white (#ffffff, written as a literal, not a token) appears in three places only: the today column of the chart, the hover of a default button, and the hover of a row.

### Named Rules
**The Three Inks Rule.** Graphite for all load and text. Redline for anything past a limit. Plate yellow for the action that is the viewer's to take. No fourth hue enters the system.

**The Two Limits Rule.** Red means past a limit, and there are exactly two limits: the load line (over capacity) and a due date (overdue, or at risk of missing it). Validation errors also use it. Red is never used for priority, missing owners, leave, or decoration.

**The One Yellow Rule.** Yellow marks an action that is the viewer's to take, in two places only: the primary action in a page's title block, and the first item in a list of decisions (the rest of the list falls back to the default button). So a screen shows at most two yellow buttons, and usually one. Counts and badges are ink, never yellow.

## Typography

**Display Font:** Sofia Sans (with ui-sans-serif, system-ui, sans-serif)
**Body Font:** Sofia Sans (same stack)
**Label/Mono Font:** Sofia Sans Semi Condensed, used for numbers only. There is no monospace.

**Character:** One DIN-flavoured sans in two widths. The regular width carries words; the semi-condensed width with tabular figures carries every number, date and id, so figures stack into clean columns without a second family.

### Hierarchy
- **Display** (700, 2rem, line-height 1.1, -0.02em): the sign-in page statement only. It steps to 2.75rem on wide screens, the one size outside the scale.
- **Headline** (700, 1.5rem / 1.75rem, -0.01em): the page title inside the title block. One per page.
- **Title** (700, 0.875rem): panel headings. A 1.1875rem / 1.5rem bold step exists for a form heading and for a score.
- **Figure** (semi-condensed 600, 1.1875rem / 1.5rem, tabular): summary values in the title block.
- **Body** (400, 0.875rem, line-height 1.5): the base size. Prose is held to 72ch.
- **Body small** (400, 0.8125rem / 1.125rem): the working size for tables, buttons, fields, navigation and list rows. Names and task titles are 600.
- **Label** (600, 0.75rem / 1rem, sentence case): field labels, column headings, tags, secondary lines under a name.

The full scale is fixed in rem: 0.75, 0.8125, 0.875, 1, 1.1875, 1.5, 2. Weights in use are 400, 500, 600 and 700; 600 is the default emphasis.

The public landing page (the one Persuade surface) adds two fluid steps above the scale, both at weight 800 and used nowhere inside the app:
- **Landing display** (`display-landing`, 800, clamp(2.5rem, 6.2vw, 5.25rem), line-height 0.98, -0.035em): the hero statement only, held to 13ch.
- **Landing headline** (`headline-landing`, 800, clamp(1.875rem, 3.6vw, 3rem), line-height 1.04, -0.028em): section titles on the landing page, held to about 22ch.

### Named Rules
**The Number Width Rule.** Every number, date and id is set in the semi-condensed width with tabular figures. This includes hours, percentages, task keys, day numbers and counts.

**The Plain Label Rule.** Labels are sentence case at 0.75rem in graphite 3. No uppercase tracked labels, no serif, no monospace.

## Layout

A fixed navigation rail (14rem) sits left of a fluid content column padded 1.5rem by 1.25rem (1rem on small screens). Content is not capped in width; charts and tables use what the window gives them.

Every page opens with the title block and a 1rem gap under it. Below it, panels stack with 1rem between them. From the `xl` breakpoint (1280px) most pages split into a fluid main column and a fixed side column of 18rem to 26rem (20rem on the Load page, where it holds the decisions list).

Rhythm inside surfaces is tight and regular: 0.875rem horizontal padding in panels and rows, 0.625rem or 0.5rem vertical padding per row, 0.5rem between inline controls. Panel heads are at least 2.5rem tall. Controls are 2rem tall, small controls 1.625rem, tags 1.25rem, navigation items 1.875rem.

Responsive behaviour, below `lg` (1024px):
- The navigation rail becomes a 3rem top bar with a Menu button that opens the rail full screen.
- Task tables become stacked rows: title first, then status and risk, then date and hours. The markup is the same, so no control is duplicated.
- Charts keep a minimum width (40rem for the load table, 34rem for the reading-size chart) and scroll sideways. The name column stays pinned with a strong rule on its right, and the view opens scrolled to the current day or week.
- The title block wraps its cells onto further lines; the action drops to the last line, right aligned.

Week view of the load chart: each week column has a real floor. The middle grid track is `minmax(n × 2.75rem, 1fr)` for n weeks, and the table's minimum width is the larger of 40rem and 16rem plus n × 2.75rem, so week columns never spill into the totals column and the name column cannot grow into their space.

The public landing page does not use the rail or the title block. It is a single column of full-width sections: content held to 78rem, side gutters of clamp(1rem, 4vw, 2.5rem), section padding of clamp(4.5rem, 9vw, 7.5rem) top and bottom. Sections alternate between the film ground and a **band** (sheet fill with 1px strong rules above and below). A sticky 3.5rem top bar on the ground gains a strong rule underneath once the page has scrolled. Feature rows split 4:8 (text beside a product image) from `lg`, alternating sides.

### Named Rules
**The Title Block Rule.** Every page opens with the title block: what is shown, for what period, what it adds up to, and the one action. Summary numbers live there and nowhere else. No stat-card rows. Where a page such as Pulse or the Tasks list needs figures above a table, they go in the title block.

## Elevation & Depth

The system is flat. Depth is conveyed by rule weight and surface tone: film ground, lighter sheet on top, a darker rail at the side, 1px rules between everything. There are no gradients used as fills.

Inset `box-shadow` is used as a drawing tool for 1px lines (the cell rules inside the title block, the top edge of a planned bar, the outline of a previewed bar). These are lines, not shadows.

### Shadow Vocabulary
- **Overlay** (`box-shadow: 0 1px 2px rgb(24 33 29 / 0.08), 0 12px 28px -10px rgb(24 33 29 / 0.3)`): dialogs, the command palette and the tooltip, the three things that sit above the page. Dialogs and the palette sit over a graphite backdrop at 42% opacity.

On the landing page the area under the hero line is "water": a 4.5% graphite tint with a 1px strong rule on its top edge and faint horizontal rules (1px every 8px) in its top 3rem. It is a tint and a ruling, not a shadow or a gradient fill.

### Named Rules
**The Flat Sheet Rule.** Nothing on the sheet casts a shadow. Only an overlay that sits above the page does. Product images are framed with a 1px graphite rule, never a drop shadow.

## Shapes

Sheets are square: the title block, panels, table rows, chart cells, notices and meters have no radius. Controls and small marks take a 2px corner: buttons, fields, tags, navigation items, count badges, initials tiles. An overlay takes 3px. Nothing is rounder than that, and nothing is a pill or a circle except the logo mark and the capacity ring on the landing hero, which is drawn as a gauge, not a container.

Borders are 1px. Graphite borders mark the outermost frame of a sheet (title block, overlay) and the rule under a table or chart heading. Strong rule borders frame panels and controls. Rule borders divide rows and days. The capacity line is the one line drawn heavier, at 1.5px. At landing scale it is drawn heavier still: the hero load line is 3px and runs edge to edge, and the capacity line in the "how the line is drawn" cells is 2px.

The recurring geometry is the hatch: diagonal lines at -45 degrees on a 5px pitch. Red lines 1.5px thick on redline wash mean excess. Grey lines 1px thick on the sheet mean time nobody can work. Hatches are built from repeating linear gradients; that is the mark, not a gradient fill.

### Named Rules
**The Printed Marks Rule.** A state is a mark that reads without colour: red diagonal hatch for excess, grey hatch for leave and holidays, solid ink for logged hours, grey fill for planned hours, yellow fill for a proposed assignment, a dashed outline only for something pending, an ink outline for a state worth noticing that is neither a limit nor pending, strike-through for done.

## Components

Components are plain and exact: ruled, flat, sized for dense rows, with state shown by border and fill.

### Buttons
- **Shape:** 2rem tall, 0.75rem horizontal padding, 2px corner, 1px strong rule border, 0.8125rem at weight 600. A small size is 1.625rem tall at 0.75rem.
- **Default:** sheet fill, graphite text. Hover turns the border graphite and the fill white. Active moves 1px down.
- **Plate:** plate yellow fill with a graphite border; hover is plate deep. Used for a title block's primary action and the first item in a list of decisions.
- **Quiet:** no border, no fill; hover fills with rail.
- **Danger:** redline ink text and border on sheet; hover fills with redline wash.
- **Disabled:** ground fill, graphite 3 text, rule border. A pending submit drops to 60% opacity.
- **Motion:** background, border, colour and the 1px press all ease over the fast duration (140ms).

### Tags
- **Style:** 1.25rem tall, 2px corner, 1px border, 0.75rem at weight 600, no fill by default with a strong rule border and graphite 2 text.
- **Over:** redline ink border and text on redline wash. For the two limits only.
- **Watch:** dashed graphite 2 border. Waiting on someone: a pending request, an unanswered ask.
- **Ink:** solid graphite border and text. Worth noticing, not a limit, not pending.
- **Solid:** graphite fill, sheet text. A settled positive state such as approved or recommended.

### Title block
A wrapping row of cells inside a 1px graphite frame on sheet. The first cell holds the page title (headline) and a one-line scope and period. Each following cell is a label (0.75rem, graphite 3) over a value (figure). A value past a limit prints in redline ink. The last cell holds scope controls and the page's one action, right aligned. Cells are at least 3.75rem tall, padded 0.625rem by 0.875rem, divided by 1px rules.

### Panels
A sheet-coloured box with a 1px strong rule border and no radius. The head is a 2.5rem row with the title at left and a count, legend or controls at right, ruled off underneath. Content sits flush; rows inside carry their own 0.875rem padding. There is no shadow and no nested panel.

### Inputs / Fields
- **Style:** 2rem tall, 0.625rem padding, 2px corner, 1px strong rule border on sheet, 0.8125rem text. Selects draw a small graphite chevron. Labels sit above at 0.75rem weight 600 in graphite 2.
- **Hover / Focus:** hover darkens the border to graphite 2; focus turns it graphite with the 2px graphite focus outline. Checkboxes and radios are tinted graphite.
- **Error / Disabled:** an invalid field takes a redline ink border, with the message under it in redline ink beside a warning icon. Disabled fields take the ground fill and graphite 3 text.

### Tables
Headings are 0.75rem weight 600 in graphite 3 over a 1px graphite rule. Rows are 0.8125rem, divided by 1px rules, and lighten to sheet on hover. Numeric columns are right aligned in the number width. Group headings are a heading row with a count. Task rows show a status mark, the title with its key under it, priority ticks, the due date, hours as a beam, and a risk tag. Done and cancelled titles are struck through. A past due date on open work prints in redline ink.

### Navigation
A rail on the rail tone with a strong rule on its right edge. Items are 1.875rem rows at 0.8125rem weight 500 in graphite 2, with a 15px line icon at 1.75 stroke. Hover is a 6% graphite tint. The current page is a solid graphite row with sheet text. Counts are small graphite badges in the number width, reversed on the current row. Group labels are 0.75rem weight 600 in graphite 3; with three or more groups they collapse and only the current group stays open. Search and the inbox stay fixed at the top, the account and sign-out at the bottom. Items have no background transition, so the current-page highlight moves instantly when the page changes. During a page transition the rail is its own named layer ("rail") and does not animate. Below `lg` the opened menu drops in (8px, state duration); collapsible groups fade their contents in.

### Marks
- **Status mark:** an 11px square that changes by drawing, not colour: open outline for to do, half filled for in progress, lower part filled for in review, crossed for blocked, solid for done, struck and faint for cancelled.
- **Priority:** four rising ticks, one to four of them at full ink and the rest at 18%.
- **Beam:** a horizontal bar of load against a limit. Ink up to the limit, a 1.5px graphite tick at the limit, red hatch past it, yellow for a proposed addition.
- **Meter:** a plain share of a whole in ink, with no limit line because nothing can be exceeded.
- **Initials:** a 2px-cornered ground tile with a strong rule border and condensed initials.
- **Empty state:** a grey-hatched field holding a sheet card that says what belongs here and how it gets here.

### Load chart (signature)
The same object everywhere it appears: the team table, the unit roll-up, the person page, the assignment panel, the sign-in page sample.

- **Cell:** one day of one person. Bars rise from the baseline. Past days are solid ink (logged). Today and future days are planned grey with a graphite 3 top edge; hours already logged today overprint in ink. A 1.5px graphite capacity line crosses each working cell at that day's capacity, so the line steps as capacity changes. Anything above it is red hatch.
- **Scale:** a person's cell is twelve hours tall, so an eight-hour line sits two thirds of the way up. Rows that stand for a unit scale to their own peak.
- **Columns:** weekdays share the width equally (minimum 1.75rem); weekends are narrow (0.4 of a weekday, minimum 0.75rem) on the rail tone. Mondays take a strong rule and print the month. Today is a white column with its day number reversed in ink. Leave and holidays are grey hatch with an L or H. Week view uses equal columns headed "Week of".
- **Row:** name column, chart, then a right-aligned total: utilization as a percentage with hours over or hours free under it. Rows are 2.75rem tall (2.25rem by default elsewhere).
- **Reading size:** 7.5rem tall with an hours axis at 0, 4, 8 and 12, and logged or planned hours over capacity printed under each day.
- **Legend:** small swatches in the panel head: logged, planned, capacity, over the line, leave or holiday, and "this task" when a preview is on.
- **Motion:** bars rise once from the baseline on first paint (520ms, expo ease out, 14ms stagger per column).

### Assignment panel (signature interaction)
Ranked candidates as rows of a radio group: person and plain-language reasons, their load line, and a score out of 100 with four small ink bars for its parts. Focusing or hovering a candidate draws the task onto that person's load line in plate yellow before anything is committed; the part that would cross the capacity line is red hatch with a graphite outline. The preview eases its height over 180ms. The chosen row takes the plate wash. The recommended person carries a solid tag. If the choice would put someone over the line, a redline wash notice says by how many hours. Overruling the recommendation asks for a reason.

### Overlay
The command palette and dialogs: sheet fill, 1px graphite border, 3px corner, the overlay shadow, a graphite backdrop. The highlighted result is a solid graphite row. The palette sits at 14vh from the top. Dialogs open from 97% scale, 6px low and transparent over the state duration with the expo ease; the backdrop fades in over the same duration.

### Tooltip
One tooltip, mounted once in the root layout so it serves the app, the landing page and sign-in: any element with a `data-tip` attribute shows it on hover or keyboard focus. Graphite fill, sheet text, 0.75rem / 1rem, 2px corner, at most 18rem wide, the overlay shadow. It is fixed-positioned so a scrolling chart never clips it, sits 6px above the element (8px below when the element is within 64px of the window top), and grows from the element's edge toward the middle of the window, so a tip on a chart cell never covers the totals column. It is kept 8px inside the window, and clears on scroll or blur. It enters by fading up 3px over the fast duration.

### Motion
One language everywhere: things arrive with a confident deceleration (the expo ease out, `cubic-bezier(0.16, 1, 0.3, 1)`) and leave faster. Three durations: **fast** (140ms) for feedback such as hover, press and tooltips; **state** (220ms) for dialogs, backdrops, form notes and disclosure; **page** (360ms) for a page settling in. Authored moments on the public pages run 500ms to 1400ms.

- **Page change:** keyed on the path, so every navigation settles, but a filter change that keeps the path stays still. The old page fades out over 120ms; the new page fades up 8px over the page duration after a 60ms wait. The rail does not move.
- **Loading:** the skeleton is shaped like the page it stands for (title block 70px, 132px below `lg`; a 42px panel header; 52px rows) and pulses on the rail tone. When the data lands it fades off over 180ms on top of the real page, instead of being swapped out.
- **Form note:** a form's result note slides down 3px into place over the state duration; its tick draws itself over 360ms.
- **Arrival (`rise`):** on the public pages and sign-in, pieces rise 14px into place in reading order, 700ms each, staggered 90ms by their index.
- **Reveal:** landing content below the fold rises 18px into view once, the first time it is 8% inside the window (opacity 600ms, movement 700ms). It is visible by default and hidden only once script runs, so the page is complete without it; anything already on screen at load is shown at once.
- **Reduced motion:** all animation and transition durations drop to effectively zero, page transitions are instant, reveals are shown, and the sample-assign walkthrough skips straight to its answer.

**The True Figure Rule.** An operational figure is printed at its true value from the first frame. No count-up, no tweening of numbers: a count-up shows false intermediate values (such as "4 of 5" beside a chart that shows 7 of 8). Bars may rise; figures do not move.

### Landing page (Persuade surface)
The public page that sells the product. It uses the same three inks, rules and marks as the app, at poster scale.

- **Hero:** the landing display statement, then the load line, a 3px graphite rule drawn left to right edge to edge (900ms), with the capacity ring sitting on it at the right: a circle drawn round once, with small bars rising inside it and a plain "Capacity" label (hidden below 640px, where it would be too small to read). Below the line, the water rises into place and settles just under it; where scroll-driven animation is supported (`@supports (animation-timeline: view())`) it rises a last 1.5rem toward the line as the hero scrolls away, and never past it. Below 768px the ring sits on its own band clear of the words.
- **How the line is drawn:** steps joined by operator signs (minus, times, or) in large condensed figures. Each step is an empty day cell (9rem tall on ground, strong rule frame, 1.5px graphite baseline, solid strong rule at the 8h mark) whose 2px capacity line starts at the full day and drops to its level when revealed (800ms, 160ms stagger). A day nobody can work is grey-hatched with no line. Below 640px each step becomes a row: a 5.5rem cell beside its figures.
- **Manifest:** a list of what the product carries, as rows ruled underneath; from 768px a three-column grid (15rem, fluid, 9rem). Rows lighten to sheet on hover.
- **Compare:** a two-column table in a 1px graphite frame: "today" on the ground, "with Loadline" on sheet, divided by a strong rule.
- **Closing band:** the only drenched surface in the system: a full-width graphite band with sheet text and the yellow action on it.
- **Role tabs:** a tab row over a graphite rule; the selected tab is solid graphite with sheet text, others graphite 2 with a rail hover. The panel's image cross-fades and its copy enters as a form note.

### Product imagery
Product images are real captures of the app, never mockups or generated art.

- Captured at exactly the CSS width they are displayed at, at 2x, so the app's 12px text stays 12px. A phone variant of the same screen is captured at 390px and shown below 640px.
- Captured with the demo date pinned (`LOADLINE_TODAY=2026-11-23`, the seed's anchor) so every image agrees on today.
- Framed with a 1px graphite rule and a ruled caption strip ("Demo data"), never a drop shadow.
- Provenance is recorded in a `.webp.json` sidecar beside each image, not embedded in the WebP.
- Paths are versioned (`/landing/v2/`): image caches key on the URL, so a recapture gets a new path.

### Sample assign (signature interaction, public)
The assignment panel as a toy, shared by the landing page and sign-in: a sample team of four over two weeks and one 12-hour task. Each person's row is a radio in a radio group. Hovering or focusing a row draws the task onto that person's load line in plate yellow (red hatch with a graphite outline for any part past the line); clicking picks them. The first time the toy is half in view it walks through the team once (from 1.2s, 1.25s per person) and settles on the person with room; any touch hands control to the visitor, and a quiet Replay button restarts it. The result is a polite live region under the chart, entering as a form note: who would go over and by how much, or how much room they have, with before and after percentages, and a solid "Recommended" tag on the best fit. The active row lightens to white, or takes the plate wash when it is the best fit. Below 640px the chart shows a shorter span of days.

## Do's and Don'ts

### Do:
- **Do** open every page with the title block and put every summary number in it.
- **Do** set every number, date and id in the semi-condensed width with tabular figures.
- **Do** draw load with the load chart components at every scale, with the capacity line at 1.5px and excess hatched red above it.
- **Do** give every state a printed mark that reads without colour, and pair any red text with weight 600 or a mark.
- **Do** keep sheets square with 1px rules, and controls at a 2px corner.
- **Do** use the three motion durations (fast 140ms, state 220ms, page 360ms) with the expo ease out, let load bars rise once on first paint, and honour reduced motion everywhere.
- **Do** show every figure at its true value from the first frame.
- **Do** keep content that reveals on scroll visible without script.
- **Do** capture product images from the app at their displayed width at 2x, with a 390px phone variant, the pinned demo date, a `.webp.json` provenance sidecar, and a new versioned path for every recapture.
- **Do** keep yellow to a page's primary action in its title block and the first item in a list of decisions.
- **Do** pin the name column and open on the current day or week when a chart scrolls sideways on a narrow screen.

### Don't:
- **Don't** use red for priority, missing owners, leave, or decoration. Red is the load line, a due date, or a validation error.
- **Don't** use yellow for counts, badges, highlights or decoration.
- **Don't** add a fourth hue, a tint for a category, or a colour per team or project.
- **Don't** build a row of stat cards above a chart or table.
- **Don't** use a dashed outline for anything except something pending.
- **Don't** add shadows to anything on the sheet, or gradient fills to any surface.
- **Don't** use a serif, a monospace, or uppercase tracked labels.
- **Don't** round anything past 3px.
- **Don't** animate numbers: no count-ups on operational figures.
- **Don't** put a background transition on navigation items, or animate the rail between pages.
- **Don't** frame product images with a drop shadow.
