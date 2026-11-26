"use server";

import { redirect } from "next/navigation";
import { endSession, homeFor, requireMe, startSession } from "../auth";
import { db } from "../db";
import { hashPassword, verifyPassword } from "../password";
import { done, fail, str, type FormState } from "./shared";

// shortcut: per-process attempt counter; move to a shared store when running more than one instance.
const attempts = new Map<string, { count: number; until: number }>();
const WINDOW = 5 * 60_000;
const MAX = 8;

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return fail("Enter your email and password.");

  const a = attempts.get(email);
  if (a && a.until > Date.now() && a.count >= MAX) return fail("Too many attempts. Wait five minutes and try again.");

  const user = await db.user.findUnique({ where: { email }, select: { id: true, role: true, active: true, passwordHash: true } });
  if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
    attempts.set(email, { count: (a && a.until > Date.now() ? a.count : 0) + 1, until: Date.now() + WINDOW });
    return fail("That email and password do not match an active account.");
  }
  attempts.delete(email);
  await startSession(user.id);
  redirect(homeFor(user.role));
}

/** One-click sign-in for the seeded demo people. Off unless DEMO_MODE is "true". */
export async function demoSignIn(fd: FormData): Promise<void> {
  if (process.env.DEMO_MODE !== "true") redirect("/login");
  const user = await db.user.findFirst({
    where: { id: str(fd, "userId"), active: true, email: { endsWith: "@meridian.demo" } },
    select: { id: true, role: true },
  });
  if (!user) redirect("/login");
  await startSession(user.id);
  redirect(homeFor(user.role));
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/login");
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMe();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (next.length < 10) return fail("Use at least 10 characters for the new password.");
  const user = await db.user.findUnique({ where: { id: me.id }, select: { passwordHash: true } });
  if (!user || !verifyPassword(current, user.passwordHash)) return fail("The current password is not right.");
  await db.user.update({ where: { id: me.id }, data: { passwordHash: hashPassword(next) } });
  return done("Password changed.");
}
