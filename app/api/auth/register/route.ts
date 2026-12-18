import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  createSession,
  hashPassword,
  isValidPassword,
  isValidUsername,
  sessionCookieOptions,
} from "@/lib/auth";
import { SupabaseRequestError, isSupabaseConfigured, sbInsert } from "@/lib/supabase";

interface RegisterBody {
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

  let body: RegisterBody;
  try {
    body = (await request.json()) as RegisterBody;
  } catch {
    return NextResponse.json({ ok: false, error: "提交的数据读不出来。" }, { status: 400 });
  }

  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");

  if (!isValidUsername(username)) {
    return NextResponse.json(
      { ok: false, error: "用户名需为 2–20 位中文、字母、数字或下划线。" },
      { status: 400 },
    );
  }
  if (username.toLowerCase() === "admin") {
    return NextResponse.json({ ok: false, error: "这个用户名不可用，请换一个。" }, { status: 409 });
  }
  if (!isValidPassword(password)) {
    return NextResponse.json({ ok: false, error: "密码需为 6–72 位。" }, { status: 400 });
  }

  try {
    await sbInsert("users", {
      username,
      password_hash: hashPassword(password),
      role: "guest",
    });
  } catch (error) {
    if (error instanceof SupabaseRequestError && error.status === 409) {
      return NextResponse.json(
        { ok: false, error: "用户名已被占用，请换一个用户名。" },
        { status: 409 },
      );
    }
    console.error("[auth] 注册失败：", error instanceof Error ? error.message : String(error));
    return NextResponse.json({ ok: false, error: "注册失败，请稍后再试。" }, { status: 500 });
  }

  try {
    const token = await createSession(username);
    const res = NextResponse.json(
      { ok: true, user: { username, role: "guest" } },
      { status: 201 },
    );
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return res;
  } catch (error) {
    console.error("[auth] 创建会话失败：", error instanceof Error ? error.message : String(error));
    return NextResponse.json(
      { ok: false, error: "账号已创建，但自动登录失败，请到登录页登录。" },
      { status: 500 },
    );
  }
}
