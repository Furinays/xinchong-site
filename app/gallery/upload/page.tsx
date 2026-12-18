import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { GalleryHeader } from "@/components/gallery-header";
import { SiteFooter } from "@/components/site-footer";
import { UploadForm } from "@/components/upload-form";
import { getSessionUser } from "@/lib/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "芯宠 · 投稿形象",
  description: "登录后把你做的芯宠桌宠形象（立绘 / 雪碧图）分享到形象广场，管理员审核后上线。",
};

export default async function UploadPage() {
  await connection();
  const user = await getSessionUser();

  return (
    <>
      <GalleryHeader />
      <main className="flex-1">
        <section className="px-5 py-10 sm:px-8">
          <div className="mx-auto max-w-5xl">
            <Link
              href="/gallery"
              className="text-sm text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              ← 返回形象广场
            </Link>

            <h1 className="mt-6 text-2xl font-semibold tracking-tight sm:text-3xl">投稿形象</h1>
            <p className="mt-3 max-w-2xl text-zinc-600 dark:text-zinc-400">
              把你做的桌宠形象分享出来。下载的人拿走的是原始 PNG，可以自己改、也可以直接导入芯宠。
            </p>

            <div className="mt-6 rounded-2xl border border-zinc-200 p-5 text-sm leading-relaxed text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
              <h2 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">投稿须知</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5">
                <li>PNG、透明背景，文件 ≤ 2 MB。</li>
                <li>
                  <strong>雪碧图</strong>：4 列；4 / 5 / 9 行；每格 64–256px（推荐 128×128）。
                </li>
                <li>
                  <strong>立绘</strong>：接近正方形（宽高比 0.7–1.4）；边长 128–1024；有透明区域。
                </li>
                <li>
                  投稿需要先登录；提交后不会立刻上线，管理员审核通过后才出现在广场。
                </li>
                <li>
                  审核标准：格式符合、内容合规（不侵权、不包含他人作品或不雅内容）、和表单填写一致。
                </li>
              </ul>
              <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
                隐私说明：投稿 = 你主动公开分享素材，上传后会出现在广场、任何人可下载。
                你给芯宠客户端用的个人照片仍然<b>只在本地处理</b>，不会上传到这里，也请不要把个人照片夹在投稿里。
              </p>
            </div>

            {user ? (
              <>
                <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-400">
                  当前登录：<strong className="text-zinc-700 dark:text-zinc-200">@{user.username}</strong>
                </p>
                <div className="mt-4">
                  <UploadForm defaultAuthor={user.username} />
                </div>
              </>
            ) : (
              <div className="mt-8 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
                <p className="text-sm text-zinc-700 dark:text-zinc-300">
                  投稿前请先登录账号。浏览和下载形象仍然不需要登录。
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                  <Link
                    href="/login?next=/gallery/upload"
                    className="rounded-full bg-zinc-900 px-5 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
                  >
                    登录
                  </Link>
                  <Link
                    href="/register?next=/gallery/upload"
                    className="rounded-full border border-zinc-300 px-5 py-2 hover:border-zinc-400 dark:border-zinc-700"
                  >
                    注册账号
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
