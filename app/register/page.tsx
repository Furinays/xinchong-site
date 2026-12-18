import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { GalleryHeader } from "@/components/gallery-header";
import { AuthForm } from "@/components/auth-form";
import { SiteFooter } from "@/components/site-footer";
import { getSessionUser } from "@/lib/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "芯宠 · 注册",
  description: "注册芯宠账号，投稿自己的桌宠形象。",
};

function safeNext(next: string | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/gallery/upload";
}

export default async function RegisterPage({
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
            <h1 className="text-2xl font-semibold tracking-tight">注册芯宠账号</h1>
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
              注册后即可投稿形象；投稿需要管理员审核。浏览和下载不需要登录。
            </p>

            {user ? (
              <div className="mt-6 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
                <p className="text-sm">
                  当前已登录：<strong>{user.username}</strong>，无需重复注册。
                </p>
                <div className="mt-4">
                  <Link href="/gallery/upload" className="text-sm underline underline-offset-4">
                    去投稿
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
                <AuthForm mode="register" next={nextPath} />
              </div>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
