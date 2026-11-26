"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { syncAlerts } from "../alerts";
import { requireMe } from "../auth";
import { db } from "../db";
import { fmtFull, fromDay, toDay } from "../dates";
import { getRules } from "../load";
import { hashPassword } from "../password";
import { ROLE_LABEL, ROLES, UNIT_LABEL, UNIT_TYPES } from "../types";
import { audit, day, done, fail, num, str, type FormState } from "./shared";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isOneOf = (list: readonly string[], v: string) => list.includes(v);
const whole = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Matches nothing, so "everyone except this id" also works when there is no id yet. */
const NO_ID = "-";

// ---- Organization ----

export async function saveUnit(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const id = str(fd, "id");
  const name = str(fd, "name");
  const code = str(fd, "code").toUpperCase();
  const type = str(fd, "type");
  const parentId = str(fd, "parentId") || null;
  const headId = str(fd, "headId") || null;
  if (!name || name.length > 80) return fail("Give the unit a name of up to 80 characters.");
  if (!/^[A-Z0-9-]{2,12}$/.test(code)) return fail("The code needs 2 to 12 characters: capital letters, digits and hyphens only.");
  if (!isOneOf(UNIT_TYPES, type)) return fail("Pick a unit type.");

  const [before, parent, clash, root, head] = await Promise.all([
    id ? db.orgUnit.findUnique({ where: { id } }) : null,
    parentId ? db.orgUnit.findUnique({ where: { id: parentId }, select: { name: true, path: true } }) : null,
    db.orgUnit.findFirst({ where: { code, NOT: { id: id || NO_ID } }, select: { name: true } }),
    db.orgUnit.findFirst({ where: { type: "ORG", NOT: { id: id || NO_ID } }, select: { name: true } }),
    headId ? db.user.findFirst({ where: { id: headId, active: true }, select: { name: true } }) : null,
  ]);
  if (id && !before) return fail("That unit no longer exists.");
  if (clash) return fail(`The code ${code} is already used by ${clash.name}. Pick another.`);
  if (type === "ORG") {
    if (root) return fail(`${root.name} is already the organization root. There can be only one.`);
    if (parentId) return fail("The organization root sits at the top. Set its parent to none.");
  } else {
    if (before?.type === "ORG") return fail("The organization root has to stay an organization.");
    if (!parent) return fail("Pick the unit this one sits under.");
  }
  if (headId && !head) return fail("The head has to be an active person.");
  if (before && parent?.path.startsWith(before.path)) return fail("A unit cannot sit under itself or one of its own sub-units.");
  if (before?.type === "CENTRE" && type !== "CENTRE" && (await db.user.count({ where: { centreId: id } })) + (await db.holiday.count({ where: { centreId: id } })) > 0)
    return fail("People or holidays still point at this centre. Move them before changing its type.");

  const data = { name, code, type, parentId, headId };
  const label = UNIT_LABEL[type].toLowerCase();
  if (!before) {
    const newId = randomUUID(); // the path contains the unit's own id, so the id is needed before the row is
    await db.orgUnit.create({ data: { ...data, id: newId, path: `${parent?.path ?? "/"}${newId}/` } });
    await audit(me, "CREATE", "OrgUnit", `Created ${label} ${name} (${code})${parent ? ` under ${parent.name}` : ""}${head ? `, headed by ${head.name}` : ""}`, newId);
    revalidatePath("/", "layout");
    return done(`Added ${name}.`);
  }

  const path = `${parent?.path ?? "/"}${id}/`;
  const below = path === before.path ? [] : await db.orgUnit.findMany({ where: { path: { startsWith: before.path }, NOT: { id } }, select: { id: true, path: true } });
  const changes = [
    before.name !== name && `renamed from ${before.name}`,
    before.code !== code && `code ${before.code} to ${code}`,
    before.type !== type && `type ${UNIT_LABEL[before.type]} to ${UNIT_LABEL[type]}`,
    before.parentId !== parentId && `moved under ${parent?.name ?? "nothing"}${below.length ? ` with ${count(below.length, "sub-unit")}` : ""}`,
    before.headId !== headId && (head ? `head set to ${head.name}` : "head removed"),
  ].filter(Boolean);
  if (!changes.length) return done("Nothing changed.");
  await db.$transaction([
    db.orgUnit.update({ where: { id }, data: { ...data, path } }),
    ...below.map((d) => db.orgUnit.update({ where: { id: d.id }, data: { path: path + d.path.slice(before.path.length) } })),
  ]);
  await audit(me, "UPDATE", "OrgUnit", `Updated ${label} ${name}: ${changes.join(", ")}`, id);
  revalidatePath("/", "layout");
  return done(`Saved ${name}.`);
}

export async function deleteUnit(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const unit = await db.orgUnit.findUnique({
    where: { id: str(fd, "id") },
    select: { id: true, name: true, code: true, type: true, _count: { select: { children: true, tasks: true, projects: true, requests: true, residents: true, memberships: true, holidays: true } } },
  });
  if (!unit) return fail("That unit no longer exists.");
  const c = unit._count;
  // Requests have no cascade and would fail at the database; people based here would silently lose their centre.
  const blocks = [
    c.children && count(c.children, "sub-unit"),
    c.tasks && count(c.tasks, "task"),
    c.projects && count(c.projects, "project"),
    c.requests && count(c.requests, "resource request"),
    c.residents && count(c.residents, "person based here", "people based here"),
  ].filter(Boolean);
  if (blocks.length) return fail(`${unit.name} still has ${blocks.join(", ")}. Move or remove them first.`);

  await db.orgUnit.delete({ where: { id: unit.id } });
  await audit(me, "DELETE", "OrgUnit", `Deleted ${UNIT_LABEL[unit.type].toLowerCase()} ${unit.name} (${unit.code})${c.memberships ? `, ending ${count(c.memberships, "membership")}` : ""}`, unit.id);
  if (c.memberships || c.holidays) await syncAlerts();
  revalidatePath("/", "layout");
  return done(`Deleted ${unit.name}.`);
}

// ---- People ----

export async function saveUser(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const id = str(fd, "id");
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const title = str(fd, "title");
  const role = str(fd, "role");
  const centreId = str(fd, "centreId") || null;
  const managerId = str(fd, "managerId") || null;
  const hours = [0, 1, 2, 3, 4, 5, 6].map((i) => num(fd, `h${i}`));
  const active = fd.get("active") === "on";
  const password = String(fd.get("password") ?? "");
  if (!name || name.length > 120) return fail("Enter the person's name, up to 120 characters.");
  if (!EMAIL.test(email) || email.length > 200) return fail("Enter a full email address, like name@example.org.");
  if (title.length > 120) return fail("Keep the title to 120 characters.");
  if (!isOneOf(ROLES, role)) return fail("Pick a role.");
  if (hours.some((h) => !(h >= 0 && h <= 16))) return fail("Working hours are 0 to 16 for each day. Use 0 for days off.");
  if ((password || !id) && password.length < 10) return fail(id ? "A new password needs at least 10 characters. Leave it empty to keep the current one." : "Set an initial password of at least 10 characters.");
  if (managerId && managerId === id) return fail("A person cannot be their own manager.");
  const workHours = hours.map((h) => Math.round(h * 100) / 100).join(",");

  const [before, clash, centre, manager] = await Promise.all([
    id ? db.user.findUnique({ where: { id }, select: { name: true, email: true, title: true, role: true, centreId: true, managerId: true, workHours: true, active: true } }) : null,
    db.user.findFirst({ where: { email, NOT: { id: id || NO_ID } }, select: { name: true } }),
    centreId ? db.orgUnit.findFirst({ where: { id: centreId, type: "CENTRE" }, select: { name: true } }) : null,
    managerId ? db.user.findUnique({ where: { id: managerId }, select: { name: true } }) : null,
  ]);
  if (id && !before) return fail("That person no longer exists.");
  if (clash) return fail(`${email} already belongs to ${clash.name}. Each person needs their own email.`);
  if (centreId && !centre) return fail("The home centre has to be a centre.");
  if (managerId && !manager) return fail("That manager no longer exists.");
  if (id === me.id && !active) return fail("You cannot deactivate your own account. Ask another admin to do it.");
  if (before?.role === "ADMIN" && before.active && (role !== "ADMIN" || !active) && !(await db.user.count({ where: { role: "ADMIN", active: true, NOT: { id } } })))
    return fail("This is the last active admin. Make someone else an admin first.");

  const data = { name, email, title, role, centreId, managerId, workHours, active };
  if (!before) {
    const u = await db.user.create({ data: { ...data, passwordHash: hashPassword(password) }, select: { id: true } });
    await audit(me, "CREATE", "User", `Added ${name} (${email}) as ${ROLE_LABEL[role]}`, u.id);
    revalidatePath("/", "layout");
    return done(`Added ${name}. Open their page to put them in a team, so their capacity counts.`);
  }

  const changes = [
    before.name !== name && `renamed from ${before.name}`,
    before.email !== email && `email to ${email}`,
    before.title !== title && `title to ${title || "none"}`,
    before.role !== role && `role ${ROLE_LABEL[before.role] ?? before.role} to ${ROLE_LABEL[role]}`,
    before.centreId !== centreId && `home centre to ${centre?.name ?? "none"}`,
    before.managerId !== managerId && `manager to ${manager?.name ?? "none"}`,
    before.workHours !== workHours && `working hours to ${workHours}`,
    before.active !== active && (active ? "reactivated" : "deactivated"),
    password && "new password set",
  ].filter(Boolean);
  if (!changes.length) return done("Nothing changed.");
  await db.user.update({ where: { id }, data: { ...data, ...(password ? { passwordHash: hashPassword(password) } : {}) } });
  await audit(me, "UPDATE", "User", `Updated ${name}: ${changes.join(", ")}`, id);
  // Hours, activation and the centre (its holidays) all move the load line.
  if (before.workHours !== workHours || before.active !== active || before.centreId !== centreId) await syncAlerts();
  revalidatePath("/", "layout");
  return done(`Saved ${name}.`);
}

export async function setMembership(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const userId = str(fd, "userId");
  const unitId = str(fd, "unitId");
  const share = num(fd, "share");
  if (!whole(share, 0, 100)) return fail("The share is a whole number from 0 to 100. Use 0 to take the person out of the team.");
  const [user, unit, held] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.orgUnit.findUnique({ where: { id: unitId }, select: { name: true } }),
    db.membership.findMany({ where: { userId }, select: { unitId: true, share: true } }),
  ]);
  if (!user) return fail("That person no longer exists.");
  if (!unit) return fail("Pick a team.");
  const current = held.find((m) => m.unitId === unitId)?.share ?? 0;
  const total = held.reduce((s, m) => s + m.share, 0);
  if (share === current) return done("Nothing changed.");
  // Lowering a share is always allowed, even while the total is still above 100.
  if (share > current && total - current + share > 100)
    return fail(`${user.name} is at ${total}% across their teams, and ${share}% in ${unit.name} would make it ${total - current + share}%. Enter ${100 - (total - current)}% or less, or lower another share first.`);

  const where = { userId_unitId: { userId, unitId } };
  if (share === 0) await db.membership.delete({ where });
  else await db.membership.upsert({ where, create: { userId, unitId, share }, update: { share } });
  const summary = share === 0 ? `Removed ${user.name} from ${unit.name}` : current ? `Changed ${user.name}'s share in ${unit.name} from ${current}% to ${share}%` : `Added ${user.name} to ${unit.name} at ${share}%`;
  await audit(me, share === 0 ? "DELETE" : current ? "UPDATE" : "CREATE", "Membership", summary, userId);
  await syncAlerts();
  revalidatePath("/", "layout");
  return done(`${summary}.`);
}

export async function setUserSkill(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const userId = str(fd, "userId");
  const skillId = str(fd, "skillId");
  const level = num(fd, "level");
  if (!whole(level, 0, 5)) return fail("Pick a level from 1 to 5, or None.");
  const where = { userId_skillId: { userId, skillId } };
  const [user, skill, held] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.skill.findUnique({ where: { id: skillId }, select: { name: true } }),
    db.userSkill.findUnique({ where, select: { level: true } }),
  ]);
  if (!user || !skill) return fail("That person or skill no longer exists.");
  if ((held?.level ?? 0) === level) return done("Nothing changed.");
  if (level === 0) await db.userSkill.delete({ where });
  else await db.userSkill.upsert({ where, create: { userId, skillId, level }, update: { level } });
  await audit(me, level === 0 ? "DELETE" : held ? "UPDATE" : "CREATE", "UserSkill", level === 0 ? `Removed ${skill.name} from ${user.name}` : `Set ${user.name}'s ${skill.name} to level ${level}`, userId);
  revalidatePath("/", "layout");
  return done(level === 0 ? `Removed ${skill.name}.` : `${skill.name} set to level ${level}.`);
}

// ---- CSV import ----

const IMPORT_COLUMNS = ["name", "email", "role", "centre_code", "team_code", "share", "weekly_hours", "title", "manager_email"];
const MAX_IMPORT_ROWS = 2000;
const MAX_IMPORT_BYTES = 1_048_576;

/**
 * Reads CSV as RFC 4180 describes it: quoted values, "" for a quote, commas and line breaks inside quotes,
 * CRLF or LF line ends. Each row carries the line it started on; blank lines are dropped.
 * `open` is the line of a quote that never closes.
 */
function parseCsv(text: string): { rows: { line: number; cells: string[] }[]; open: number | null } {
  const rows: { line: number; cells: string[] }[] = [];
  const s = text.replace(/^﻿/, "");
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let start = 1;
  let opened = 0;
  const endRow = () => {
    cells.push(cell);
    if (cells.some((c) => c.trim())) rows.push({ line: start, cells: cells.map((c) => c.trim()) });
    cells = [];
    cell = "";
  };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else {
        if (ch === "\n") line++;
        cell += ch;
      }
    } else if (ch === '"' && !cell.trim()) {
      cell = "";
      quoted = true;
      opened = line;
    } else if (ch === ",") {
      cells.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      endRow();
      start = ++line;
    } else cell += ch;
  }
  if (cell || cells.length) endRow();
  return { rows, open: quoted ? opened : null };
}

interface Known {
  /** Email of everyone already in the system, to their id. */
  emails: Map<string, string>;
  /** Unit code, upper case, to the unit. */
  units: Map<string, { id: string; type: string }>;
}
interface NewPerson {
  line: number;
  name: string;
  email: string;
  role: string;
  title: string;
  centreId: string | null;
  unitId: string | null;
  share: number;
  workHours: string;
  managerEmail: string;
}

/** Checks every row of a people CSV against what already exists. Pure: nothing is read or written here. */
function planImport(text: string, known: Known): { people: NewPerson[]; problems: string[] } {
  const { rows, open } = parseCsv(text);
  const stop = (problem: string) => ({ people: [], problems: [problem] });
  if (open) return stop(`Line ${open}: a quoted value is opened but never closed`);
  const [head, ...body] = rows;
  const cols = head?.cells.map((c) => c.toLowerCase()) ?? [];
  const allowed = `The columns are ${IMPORT_COLUMNS.join(", ")}`;
  if (!cols.includes("name") || !cols.includes("email")) return stop(`The first line has to be a header row with at least name and email. ${allowed}`);
  const unknown = cols.filter((c) => !IMPORT_COLUMNS.includes(c));
  if (unknown.length) return stop(`Line ${head.line}: the header has ${count(unknown.length, "column")} Loadline does not know (${unknown.join(", ")}). ${allowed}`);
  if (new Set(cols).size !== cols.length) return stop(`Line ${head.line}: a column appears twice in the header`);
  if (!body.length) return stop("The header row is there, but no people follow it");
  if (body.length > MAX_IMPORT_ROWS) return stop(`That is ${body.length} people. Import at most 2,000 at a time`);

  const problems: [line: number, text: string][] = [];
  const people: NewPerson[] = [];
  const firstSeen = new Map<string, number>();
  for (const r of body) {
    const bad = (text: string) => problems.push([r.line, text]);
    if (r.cells.length > cols.length) {
      bad(`has ${r.cells.length} values but the header has ${cols.length} columns. Put a value that contains a comma in double quotes`);
      continue;
    }
    const v = (col: string) => r.cells[cols.indexOf(col)] ?? "";
    const name = v("name");
    const email = v("email").toLowerCase();
    const role = (v("role") || "EMPLOYEE").toUpperCase();
    const centre = known.units.get(v("centre_code").toUpperCase());
    const team = known.units.get(v("team_code").toUpperCase());
    const share = v("share") ? Number(v("share")) : 100;
    const weekly = v("weekly_hours") ? Number(v("weekly_hours")) : 40;
    const managerEmail = v("manager_email").toLowerCase();

    if (!name) bad("name is missing");
    else if (name.length > 120) bad("name is longer than 120 characters");
    if (!email) bad("email is missing");
    else if (!EMAIL.test(email) || email.length > 200) bad(`${email} is not a full email address`);
    else if (known.emails.has(email)) bad(`${email} already belongs to someone in Loadline`);
    else if (firstSeen.has(email)) bad(`${email} is also on line ${firstSeen.get(email)}`);
    else firstSeen.set(email, r.line);
    if (!isOneOf(ROLES, role)) bad(`no role called ${v("role")}. Use ${ROLES.join(", ")}`);
    if (v("centre_code") && centre?.type !== "CENTRE") bad(`no centre with code ${v("centre_code")}`);
    if (v("team_code") && !team) bad(`no team with code ${v("team_code")}`);
    if (!whole(share, 1, 100)) bad(`share has to be a whole number from 1 to 100, not ${v("share")}`);
    if (!(weekly >= 0 && weekly <= 80)) bad(`weekly_hours has to be from 0 to 80, not ${v("weekly_hours")}`);
    if (v("title").length > 120) bad("title is longer than 120 characters");
    if (managerEmail && managerEmail === email) bad("a person cannot be their own manager");

    const daily = Math.round((weekly / 5) * 100) / 100;
    people.push({ line: r.line, name, email, role, title: v("title"), centreId: centre?.id ?? null, unitId: team?.id ?? null, share, workHours: `${daily},${daily},${daily},${daily},${daily},0,0`, managerEmail });
  }
  // A manager may be further down the same file, so this waits until every row is read.
  for (const p of people) {
    if (p.managerEmail && p.managerEmail !== p.email && !known.emails.has(p.managerEmail) && !firstSeen.has(p.managerEmail))
      problems.push([p.line, `no person with email ${p.managerEmail} in Loadline or in this file`]);
  }
  return { people, problems: problems.sort((a, z) => a[0] - z[0]).map(([line, text]) => `Line ${line}: ${text}`) };
}

export async function importPeople(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const pasted = String(fd.get("csv") ?? "");
  const file = fd.get("file");
  const upload = file instanceof File && file.size > 0 ? file : null;
  const password = String(fd.get("password") ?? "");
  if (upload && pasted.trim()) return fail("Paste the rows or choose a file, not both.");
  if (!upload && !pasted.trim()) return fail("Paste the CSV rows or choose a .csv file.");
  if (upload && !/\.csv$/i.test(upload.name)) return fail("Choose a file that ends in .csv.");
  if ((upload?.size ?? pasted.length) > MAX_IMPORT_BYTES) return fail("That is more than 1 MB. Split it into smaller files.");
  if (password.length < 10) return fail("Set an initial password of at least 10 characters. Everyone imported signs in with it the first time.");

  const [users, units] = await Promise.all([
    db.user.findMany({ select: { id: true, email: true } }),
    db.orgUnit.findMany({ select: { id: true, code: true, type: true } }),
  ]);
  const known: Known = { emails: new Map(users.map((u) => [u.email.toLowerCase(), u.id])), units: new Map(units.map((u) => [u.code.toUpperCase(), u])) };
  const { people, problems } = planImport(upload ? await upload.text() : pasted, known);
  if (problems.length)
    return fail(`Nothing was imported. ${problems.slice(0, 8).join(". ")}.${problems.length > 8 ? ` And ${count(problems.length - 8, "more problem")}.` : ""}`);

  const ids = new Map(people.map((p) => [p.email, randomUUID()]));
  // One hash for the batch: everyone starts on the same password anyway, and scrypt per row would take minutes.
  const passwordHash = hashPassword(password);
  const reports = new Map<string, string[]>();
  for (const p of people) {
    if (!p.managerEmail) continue;
    const managerId = ids.get(p.managerEmail) ?? known.emails.get(p.managerEmail)!;
    (reports.get(managerId) ?? reports.set(managerId, []).get(managerId)!).push(ids.get(p.email)!);
  }
  await db.$transaction([
    db.user.createMany({ data: people.map((p) => ({ id: ids.get(p.email)!, name: p.name, email: p.email, title: p.title, role: p.role, centreId: p.centreId, workHours: p.workHours, passwordHash })) }),
    db.membership.createMany({ data: people.filter((p) => p.unitId).map((p) => ({ userId: ids.get(p.email)!, unitId: p.unitId!, share: p.share })) }),
    // Managers last: they may be people created by the first statement.
    ...[...reports].map(([managerId, who]) => db.user.updateMany({ where: { id: { in: who } }, data: { managerId } })),
  ]);

  const n = count(people.length, "person", "people");
  await audit(me, "IMPORT", "User", `Imported ${n} from CSV: ${people.slice(0, 3).map((p) => p.name).join(", ")}${people.length > 3 ? ` and ${people.length - 3} more` : ""}`);
  await syncAlerts();
  revalidatePath("/", "layout");
  return done(`Imported ${n}.`);
}

// ---- Calendars ----

export async function saveHoliday(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const date = day(fd, "date");
  const name = str(fd, "name");
  const centreId = str(fd, "centreId") || null;
  if (!date) return fail("Pick the date.");
  if (!name || name.length > 80) return fail("Name the holiday, in up to 80 characters.");
  const centre = centreId ? await db.orgUnit.findFirst({ where: { id: centreId, type: "CENTRE" }, select: { name: true } }) : null;
  if (centreId && !centre) return fail("Pick a centre, or leave it on all centres.");
  const where = `${fmtFull(date)} for ${centre?.name ?? "all centres"}`;
  if (await db.holiday.count({ where: { date: fromDay(date), name, centreId } })) return fail(`${name} is already on the calendar on ${where}.`);

  const h = await db.holiday.create({ data: { date: fromDay(date), name, centreId } });
  await audit(me, "CREATE", "Holiday", `Added holiday ${name} on ${where}`, h.id);
  await syncAlerts();
  revalidatePath("/", "layout");
  return done(`Added ${name} on ${where}.`);
}

export async function deleteHoliday(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const h = await db.holiday.findUnique({ where: { id: str(fd, "id") }, select: { id: true, name: true, date: true, centre: { select: { name: true } } } });
  if (!h) return fail("That holiday is already gone.");
  await db.holiday.delete({ where: { id: h.id } });
  await audit(me, "DELETE", "Holiday", `Removed holiday ${h.name} on ${fmtFull(toDay(h.date))} for ${h.centre?.name ?? "all centres"}`, h.id);
  await syncAlerts();
  revalidatePath("/", "layout");
  return done(`Removed ${h.name}.`);
}

// ---- Skills ----

export async function saveSkill(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const id = str(fd, "id");
  const name = str(fd, "name");
  const category = str(fd, "category") || "General";
  if (!name || name.length > 60) return fail("Name the skill, in up to 60 characters.");
  if (category.length > 40) return fail("Keep the category to 40 characters.");
  const [before, clash] = await Promise.all([
    id ? db.skill.findUnique({ where: { id } }) : null,
    db.skill.findFirst({ where: { name, NOT: { id: id || NO_ID } }, select: { category: true } }),
  ]);
  if (id && !before) return fail("That skill no longer exists.");
  if (clash) return fail(`${name} is already on the list, under ${clash.category}.`);

  if (!before) {
    const s = await db.skill.create({ data: { name, category } });
    await audit(me, "CREATE", "Skill", `Added skill ${name} under ${category}`, s.id);
  } else {
    if (before.name === name && before.category === category) return done("Nothing changed.");
    await db.skill.update({ where: { id }, data: { name, category } });
    await audit(me, "UPDATE", "Skill", before.name === name ? `Moved skill ${name} from ${before.category} to ${category}` : `Renamed skill ${before.name} to ${name}${before.category === category ? "" : `, now under ${category}`}`, id);
  }
  revalidatePath("/", "layout");
  return done(before ? `Saved ${name}.` : `Added ${name}.`);
}

export async function deleteSkill(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const skill = await db.skill.findUnique({ where: { id: str(fd, "id") }, select: { id: true, name: true, _count: { select: { users: true, tasks: true } } } });
  if (!skill) return fail("That skill is already gone.");
  if (fd.get("confirm") !== "on") return fail("Tick the box first. Deleting takes the skill off everyone who holds it and every task that needs it.");
  await db.skill.delete({ where: { id: skill.id } });
  await audit(me, "DELETE", "Skill", `Deleted skill ${skill.name}, held by ${count(skill._count.users, "person", "people")} and needed by ${count(skill._count.tasks, "task")}`, skill.id);
  revalidatePath("/", "layout");
  return done(`Deleted ${skill.name}.`);
}

// ---- Alert rules ----

export async function saveRules(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  if (me.role !== "ADMIN") return fail("Only an admin can change this.");
  const next = { overloadPct: num(fd, "overloadPct"), underloadPct: num(fd, "underloadPct"), sustainedWeeks: num(fd, "sustainedWeeks") };
  if (!whole(next.overloadPct, 50, 200)) return fail("The overload line is a whole number from 50 to 200.");
  if (!whole(next.underloadPct, 0, 100)) return fail("The under-use line is a whole number from 0 to 100.");
  if (next.underloadPct >= next.overloadPct) return fail("The under-use line has to be below the overload line.");
  if (!whole(next.sustainedWeeks, 2, 8)) return fail("Sustained overload is a whole number of weeks from 2 to 8.");

  const before = await getRules();
  const changes = [
    before.overloadPct !== next.overloadPct && `overload line ${before.overloadPct}% to ${next.overloadPct}%`,
    before.underloadPct !== next.underloadPct && `under-use line ${before.underloadPct}% to ${next.underloadPct}%`,
    before.sustainedWeeks !== next.sustainedWeeks && `sustained overload ${before.sustainedWeeks} to ${next.sustainedWeeks} weeks`,
  ].filter(Boolean);
  if (!changes.length) return done("Nothing changed.");
  await db.$transaction(
    Object.entries(next).map(([k, v]) => db.setting.upsert({ where: { key: `rules.${k}` }, create: { key: `rules.${k}`, value: String(v) }, update: { value: String(v) } })),
  );
  await audit(me, "UPDATE", "Rules", `Changed alert rules: ${changes.join(", ")}`);
  await syncAlerts();
  revalidatePath("/", "layout");
  return done("Saved. Alerts now follow the new thresholds.");
}
