import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE = "cagnotte_admin";
export const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 12; // 12 h

function getPassword(): string {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("ADMIN_PASSWORD n'est pas définie.");
  return password;
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/** Jeton de session dérivé du mot de passe : changer le mot de passe invalide les sessions. */
export function sessionToken(): string {
  return createHmac("sha256", getPassword()).update("cagnotte-admin-session").digest("hex");
}

export function checkPassword(candidate: string): boolean {
  return safeEqual(candidate, getPassword());
}

export function isAdminRequest(req: NextRequest): boolean {
  const value = req.cookies.get(ADMIN_COOKIE)?.value;
  if (!value) return false;
  return safeEqual(value, sessionToken());
}
