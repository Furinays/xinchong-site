import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { GalleryHeader } from "@/components/gallery-header";
import { AuthForm } from "@/components/auth-form";
import { LogoutButton } from "@/components/logout-button";
import { SiteFooter } from "@/components/site-footer";
import { getSessionUser } from "@/lib/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "芯宠 · 登录",
  description: "登录芯宠账号，投稿自己的桌宠形象。",
};

function safeNext(next: string | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/gallery";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await connection();
  const { next } = await searchParams;
  const user = await getSessionUser();
  const nextPath = safeNext(next);

  return (
    <>
      <GalleryHeader />
      <main className="flex-1">
        <section className="px-5 py-12 sm:px-8">
          <div className="mx-auto max-w-md">
            <h1 className="text-2xl font-semibold tracking-tight">登录芯宠</h1>
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
              登录后可以投稿形象，投稿需要管理员审核通过后才出现在广场。浏览和下载不需要登录。
            </p>

            {user ? (
              <div className="mt-6 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
                <p className="text-sm">
                  当前已登录：<strong>{user.username}</strong>
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                  <Link
                    href="/gallery/upload"
                    className="rounded-full bg-zinc-900 px-5 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
                  >
                    去投稿
                  </Link>
                  {user.role === "admin" && (
                    <Link
                      href="/admin"
                      className="rounded-full border border-zinc-300 px-5 py-2 hover:border-zinc-400 dark:border-zinc-700"
                    >
                      管理后台
                    </Link>
                  )}
                  <LogoutButton className="text-sm text-zinc-500 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100" />
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
                <AuthForm mode="login" next={nextPath} />
              </div>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
