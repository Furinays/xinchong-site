import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isSupabaseConfigured, sbDelete, sbInsert, sbSelect } from "./supabase";

/**
 * 账号体系（P2-18）：
 * - 用户名是主键，注册默认 guest；
 * - 管理员账号由 SQL 初始化（Admin）；
 * - 会话放在 Supabase sessions 表，浏览器只拿 HttpOnly cookie。
 */

export const SESSION_COOKIE = "xinchong_session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export type UserRole = "guest" | "admin";

export interface AuthUser {
  username: string;
  role: UserRole;
}

interface UserRow {
  username: string;
  password_hash: string;
  role: UserRole;
}

interface SessionRow {
  username: string;
  expires_at: string;
}

const SCRYPT_PREFIX = "scrypt$";

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `${SCRYPT_PREFIX}${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored.startsWith(SCRYPT_PREFIX)) return false;
  const parts = stored.slice(SCRYPT_PREFIX.length).split("$");
  if (parts.length !== 2) return false;
  try {
    const salt = Buffer.from(parts[0], "hex");
    const expected = Buffer.from(parts[1], "hex");
    const actual = scryptSync(password, salt, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function isValidUsername(username: string): boolean {
  return /^[A-Za-z0-9_\u4e00-\u9fa5]{2,20}$/.test(username);
}

export function isValidPassword(password: string): boolean {
  return typeof password === "string" && password.length >= 6 && password.length <= 72;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionCookieOptions(): {
  httpOnly: boolean;
  sameSite: "lax";
  secure: boolean;
  path: string;
  maxAge: number;
} {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

/** 注册/登录时用：当前登录用户（可能为 null）。 */
export async function getSessionUser(): Promise<AuthUser | null> {
  if (!isSupabaseConfigured()) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const tokenHash = hashToken(token);
    const sessions = await sbSelect<SessionRow>(
      "sessions",
      `token_hash=eq.${encodeURIComponent(tokenHash)}&select=username,expires_at`,
    );
    const session = sessions[0];
    if (!session) return null;
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      await sbDelete("sessions", `token_hash=eq.${encodeURIComponent(tokenHash)}`).catch(() => {});
      return null;
    }
    const users = await sbSelect<UserRow>(
      "users",
      `username=eq.${encodeURIComponent(session.username)}&select=username,password_hash,role`,
    );
    const user = users[0];
    if (!user) return null;
    return { username: user.username, role: user.role === "admin" ? "admin" : "guest" };
  } catch (error) {
    console.error("[auth] 读取会话失败：", error instanceof Error ? error.message : String(error));
    return null;
  }
}

export async function findUserByUsername(username: string): Promise<UserRow | null> {
  const rows = await sbSelect<UserRow>(
    "users",
    `username=eq.${encodeURIComponent(username)}&select=username,password_hash,role`,
  );
  return rows[0] ?? null;
}

export async function createSession(username: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();
  await sbInsert("sessions", {
    token_hash: hashToken(token),
    username,
    expires_at: expiresAt,
  });
  // 顺手清理过期会话，失败不影响登录。
  await sbDelete("sessions", `expires_at=lt.${encodeURIComponent(new Date().toISOString())}`).catch(() => {});
  return token;
}

export async function destroySession(token: string): Promise<void> {
  await sbDelete("sessions", `token_hash=eq.${encodeURIComponent(hashToken(token))}`).catch(() => {});
}
