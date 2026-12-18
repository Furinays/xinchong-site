import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { GalleryHeader } from "@/components/gallery-header";
import { GalleryPreview } from "@/components/gallery-preview";
import { SiteFooter } from "@/components/site-footer";
import { DeleteSubmissionButton } from "@/components/delete-submission-button";
import { galleryTypeLabel } from "@/lib/gallery";
import { listGalleryItemsMerged } from "@/lib/gallery-server";
import { getSessionUser } from "@/lib/auth";
import { issuesUrl } from "@/lib/release";

export const instant = false;

export const metadata: Metadata = {
  title: "芯宠 · 形象广场",
  description: "浏览、下载大家分享的芯宠桌宠形象，下载原始 PNG 后可以自行修改或直接导入芯宠。",
};

export default async function GalleryPage() {
  await connection();
  const items = await listGalleryItemsMerged();
  const user = await getSessionUser();
  const isAdmin = user?.role === "admin";

  return (
    <>
      <GalleryHeader />
      <main className="flex-1">
        <section className="px-5 py-12 sm:px-8">
          <div className="mx-auto max-w-5xl">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  形象广场
                </h1>
                <p className="mt-3 max-w-xl text-zinc-600 dark:text-zinc-400">
                  大家分享的桌宠形象。下载原图，用自己的工具改一改，或者直接导入芯宠。
                </p>
              </div>
              <Link
                href="/gallery/upload"
                className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                投稿形象
              </Link>
            </div>

            <p className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs leading-relaxed text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
              这里的图片都是用户主动公开分享的素材。你上传给芯宠的个人照片仍然只在本地处理，
              不会上传云端；广场只收你主动投稿、愿意公开分享的桌宠形象。
            </p>

            {items.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-zinc-300 px-6 py-16 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                还没有人投稿，来做第一个分享形象的人吧。
                <div className="mt-4">
                  <Link href="/gallery/upload" className="font-medium text-zinc-900 underline underline-offset-4 dark:text-zinc-50">
                    去投稿
                  </Link>
                </div>
              </div>
            ) : (
              <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
                  >
                    <Link href={item.detailUrl} className="block">
                      <GalleryPreview item={item} className="aspect-square w-full rounded-xl" />
                      <h2 className="mt-4 text-base font-medium">{item.name}</h2>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {item.author} · {galleryTypeLabel(item.type)}
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {item.desc || "作者没有写简介。"}
                      </p>
                    </Link>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <a
                        href={item.downloadUrl}
                        className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
                      >
                        下载 PNG
                      </a>
                      <div className="flex items-center gap-3">
                        {isAdmin && item.source === "db" && (
                          <DeleteSubmissionButton id={item.id} name={item.name} />
                        )}
                        <Link
                          href={item.detailUrl}
                          className="text-xs text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                        >
                          详情 →
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-10 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              发现侵权或不想让某个形象出现在这里？欢迎到{" "}
              <a
                href={issuesUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                GitHub Issues
              </a>{" "}
              留言，我们会在核实后下架。
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
