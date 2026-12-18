"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface AuthResult {
  ok?: boolean;
  error?: string;
  user?: { username: string; role: "guest" | "admin" };
}

export function AuthForm({
  mode,
  next = "/gallery",
}: {
  mode: "login" | "register";
  next?: string;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isRegister = mode === "register";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (isRegister && password !== confirm) {
      setError("两次输入的密码不一样。");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json().catch(() => null)) as AuthResult | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? `操作失败（${res.status}），请稍后再试。`);
        return;
      }
      const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/gallery";
      router.push(target);
      router.refresh();
    } catch {
      setError("网络异常，请稍后再试。");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm outline-none transition-colors focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
      <label className="block text-sm">
        用户名
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
          autoComplete="username"
          minLength={2}
          maxLength={20}
          placeholder={isRegister ? "2–20 位中文、字母、数字或下划线" : "请输入用户名"}
          className={inputClass}
        />
      </label>
      <label className="block text-sm">
        密码
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          autoComplete={isRegister ? "new-password" : "current-password"}
          minLength={6}
          maxLength={72}
          placeholder={isRegister ? "至少 6 位" : "请输入密码"}
          className={inputClass}
        />
      </label>
      {isRegister && (
        <label className="block text-sm">
          再输一次密码
          <input
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
            autoComplete="new-password"
            minLength={6}
            maxLength={72}
            placeholder="确认密码"
            className={inputClass}
          />
        </label>
      )}

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="mt-1 rounded-full bg-zinc-900 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        {busy ? "请稍候…" : isRegister ? "注册并登录" : "登录"}
      </button>

      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        {isRegister ? (
          <>
            已有账号？{" "}
            <Link
              href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}
              className="underline underline-offset-4 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              去登录
            </Link>
          </>
        ) : (
          <>
            还没有账号？{" "}
            <Link
              href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}
              className="underline underline-offset-4 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              注册一个
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
