import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  createSession,
  findUserByUsername,
  isValidPassword,
  sessionCookieOptions,
  verifyPassword,
} from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";

interface LoginBody {
  username?: unknown;
  password?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "账号服务还没配置好，请稍后再试。" },
      { status: 503 },
    );
  }

  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json({ ok: false, error: "提交的数据读不出来。" }, { status: 400 });
  }

  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");
  if (!username || !password) {
    return NextResponse.json({ ok: false, error: "请输入用户名和密码。" }, { status: 400 });
  }
  if (!isValidPassword(password)) {
    return NextResponse.json({ ok: false, error: "用户名或密码不正确。" }, { status: 401 });
  }

  try {
    const user = await findUserByUsername(username);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ ok: false, error: "用户名或密码不正确。" }, { status: 401 });
    }
    const token = await createSession(user.username);
    const res = NextResponse.json({
      ok: true,
      user: { username: user.username, role: user.role === "admin" ? "admin" : "guest" },
    });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return res;
  } catch (error) {
    console.error("[auth] 登录失败：", error instanceof Error ? error.message : String(error));
    return NextResponse.json({ ok: false, error: "登录失败，请稍后再试。" }, { status: 500 });
  }
}
