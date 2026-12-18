import Link from "next/link";
import { repoUrl } from "@/lib/release";
import { getSessionUser } from "@/lib/auth";
import { LogoutButton } from "./logout-button";

/** 形象广场 / 投稿页使用的顶栏：导航用绝对路径（首页的锚点在子页不生效） */
export async function GalleryHeader() {
  const user = await getSessionUser();
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/75 backdrop-blur-md dark:border-zinc-800/70 dark:bg-zinc-950/70">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-5 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          <span aria-hidden className="text-lg leading-none">🐾</span>
          <span>芯宠</span>
        </Link>

        <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
          <Link
            href="/gallery"
            className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            形象广场
          </Link>
          <Link
            href="/gallery/upload"
            className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            投稿形象
          </Link>
          <Link
            href="/my-submissions"
            className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            我的投稿
          </Link>
          {user ? (
            <>
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-50"
                >
                  管理后台
                </Link>
              )}
              <span className="text-xs text-zinc-400">@{user.username}</span>
              <LogoutButton />
            </>
          ) : (
            <Link
              href="/login"
              className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-50"
            >
              登录
            </Link>
          )}
          <Link
            href="/"
            className="hidden transition-colors hover:text-zinc-900 sm:inline dark:hover:text-zinc-50"
          >
            返回官网
          </Link>
          <a
            href={repoUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden rounded-full border border-zinc-300 px-3 py-1 text-xs text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-900 sm:inline dark:border-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            GitHub
          </a>
        </nav>
      </div>
    </header>
  );
}
