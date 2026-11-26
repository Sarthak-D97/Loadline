import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";

const COOKIE = "loadline_session";
const WEEK = 7 * 24 * 3600 * 1000;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET is missing or too short. Set it in .env (see .env.example).");
  return s;
}
const sign = (value: string) => createHmac("sha256", secret()).update(value).digest("base64url");

export async function startSession(userId: string): Promise<void> {
  const exp = Date.now() + WEEK;
  const body = `${userId}.${exp}`;
  (await cookies()).set(COOKIE, `${body}.${sign(body)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(exp),
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export interface UnitRef {
  id: string;
  name: string;
  code: string;
  type: string;
  path: string;
}

export interface Me {
  id: string;
  name: string;
  email: string;
  role: string;
  title: string;
  centreId: string | null;
  managerId: string | null;
  /** Units this person heads. Their scope is these units and everything under them. */
  heads: UnitRef[];
  teams: (UnitRef & { share: number })[];
  /** Sees the whole organization: admin, leadership, resource planner. */
  wide: boolean;
  /** May create, assign and change work inside their scope. */
  canManage: boolean;
}

/** The signed-in person, or null. Cached for the request. */
export const getMe = cache(async (): Promise<Me | null> => {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const cut = raw.lastIndexOf(".");
  const body = raw.slice(0, cut);
  const given = Buffer.from(raw.slice(cut + 1));
  const expected = Buffer.from(sign(body));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const [userId, exp] = body.split(".");
  if (!userId || Number(exp) < Date.now()) return null;

  const u = await db.user.findFirst({
    where: { id: userId, active: true },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      title: true,
      centreId: true,
      managerId: true,
      heads: { select: { id: true, name: true, code: true, type: true, path: true }, orderBy: { path: "asc" } },
      memberships: { select: { share: true, unit: { select: { id: true, name: true, code: true, type: true, path: true } } } },
    },
  });
  if (!u) return null;
  const wide = ["ADMIN", "EXECUTIVE", "PLANNER"].includes(u.role);
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    title: u.title,
    centreId: u.centreId,
    managerId: u.managerId,
    heads: u.heads,
    teams: u.memberships.map((m) => ({ ...m.unit, share: m.share })),
    wide,
    canManage: u.role === "ADMIN" || u.role === "PLANNER" || ((u.role === "MANAGER" || u.role === "LEAD") && u.heads.length > 0),
  };
});

export async function requireMe(): Promise<Me> {
  const me = await getMe();
  if (!me) redirect("/login");
  return me;
}

/** Use at the top of a page that only some roles may open. Anyone else gets a 404, not a hint. */
export async function requireRole(...roles: string[]): Promise<Me> {
  const me = await requireMe();
  if (!roles.includes(me.role)) notFound();
  return me;
}

export const homeFor = (role: string): string =>
  ({ ADMIN: "/admin/people", EXECUTIVE: "/pulse", PLANNER: "/planner", MANAGER: "/team", LEAD: "/team" })[role] ?? "/me";
