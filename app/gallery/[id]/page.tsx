import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { GalleryHeader } from "@/components/gallery-header";
import { GalleryPreview } from "@/components/gallery-preview";
import { SiteFooter } from "@/components/site-footer";
import { galleryTypeLabel } from "@/lib/gallery";
import { getGalleryItemMerged } from "@/lib/gallery-server";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  await connection();
  const item = await getGalleryItemMerged(id);
  return {
    title: item ? `芯宠 · ${item.name} · 形象广场` : "芯宠 · 形象广场",
    description: item ? `${item.name}（${item.author}）分享的芯宠桌面形象` : undefined,
  };
}

export default async function GalleryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await connection();
  const item = await getGalleryItemMerged(id);
  if (!item) notFound();

  const rows: Array<[string, string]> = [
    ["作者", item.author],
    ["类型", galleryTypeLabel(item.type)],
    ["规格", item.specs],
    ["授权", item.license],
    ["文件大小", `${item.sizeKB} KB`],
    ...(item.uploadedAt ? ([["上传时间", item.uploadedAt]] as Array<[string, string]>) : []),
  ];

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

            <div className="mt-6 grid gap-8 sm:grid-cols-[minmax(0,340px)_1fr] sm:items-start">
              <div className="rounded-3xl border border-zinc-200 p-5 dark:border-zinc-800">
                <GalleryPreview item={item} className="aspect-square w-full rounded-2xl" />
                <p className="mt-3 text-center text-xs text-zinc-400">
                  {item.type === "sprite" ? "预览为雪碧图第一格" : "原图预览"}
                </p>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{item.name}</h1>
                  <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
                    {galleryTypeLabel(item.type)}
                  </span>
                  <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
                    {item.license}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {item.desc || "作者没有写简介。"}
                </p>

                <dl className="mt-6 grid grid-cols-[76px_1fr] gap-x-4 gap-y-2.5 text-sm">
                  {rows.map(([key, value]) => (
                    <div key={key} className="contents">
                      <dt className="text-zinc-400">{key}</dt>
                      <dd className="text-zinc-700 dark:text-zinc-200">{value}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href={item.downloadUrl}
                    className="rounded-full bg-zinc-900 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
                  >
                    下载原始 PNG
                  </a>
                  <Link
                    href="/gallery/upload"
                    className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-zinc-100"
                  >
                    我也来投稿
                  </Link>
                </div>
                <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                  下载到的是原始 PNG，不是已经装好的角色；你可以直接导入芯宠，也可以先用绘图软件改一改。
                </p>

                <div className="mt-8 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
                  <h2 className="text-sm font-medium">怎么导入芯宠</h2>
                  <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                    <li>右键托盘图标 →「设置…」打开控制中心，切到「我的形象」。</li>
                    <li>
                      立绘选「导入立绘（单张）」，雪碧图选「导入雪碧图（多帧）」。
                    </li>
                    <li>选中刚下载的 PNG，导入成功后桌宠会立刻换上。</li>
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
