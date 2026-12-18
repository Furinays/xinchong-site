import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { GalleryHeader } from "@/components/gallery-header";
import { SiteFooter } from "@/components/site-footer";
import { MySubmissions, type MySubmissionItem } from "@/components/my-submissions";
import { getSessionUser } from "@/lib/auth";
import { listDbGalleryRowsByUser } from "@/lib/gallery-db";
import { storagePublicUrl } from "@/lib/supabase";
import { formatBeijingDateTime } from "@/lib/time";

export const instant = false;

export const metadata: Metadata = {
  title: "芯宠 · 我的投稿",
  description: "查看并管理自己投稿到形象广场的桌宠形象。",
};

export default async function MySubmissionsPage() {
  await connection();
  const user = await getSessionUser();

  if (!user) {
    return (
      <>
        <GalleryHeader />
        <main className="flex-1">
          <section className="px-5 py-12 sm:px-8">
            <div className="mx-auto max-w-lg rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
              <h1 className="text-xl font-semibold tracking-tight">我的投稿</h1>
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                请先登录账号，再查看和管理自己的投稿。
              </p>
              <Link
                href="/login?next=/my-submissions"
                className="mt-5 inline-block rounded-full bg-zinc-900 px-5 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                去登录
              </Link>
            </div>
          </section>
        </main>
        <SiteFooter />
      </>
    );
  }

  const rows = await listDbGalleryRowsByUser(user.username);
  const items: MySubmissionItem[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    author: row.author,
    type: row.type,
    license: row.license || "原创",
    description: row.description ?? "",
    status: row.status,
    createdAt: formatBeijingDateTime(row.created_at),
    reviewedAt: formatBeijingDateTime(row.reviewed_at) || null,
    rejectReason: row.reject_reason,
    previewUrl:
      row.status === "approved"
        ? storagePublicUrl(row.image_path)
        : `/api/gallery/${encodeURIComponent(row.id)}/image`,
    detailUrl: `/gallery/${row.id}`,
  }));

  return (
    <>
      <GalleryHeader />
      <main className="flex-1">
        <section className="px-5 py-10 sm:px-8">
          <div className="mx-auto max-w-5xl">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">我的投稿</h1>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  @{user.username} 投稿过的形象。待审核/已驳回会显示在这里；删除后不可恢复。时间均按北京时间显示。
                </p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <Link href="/gallery/upload" className="underline underline-offset-4">
                  继续投稿
                </Link>
                <Link
                  href="/gallery"
                  className="text-zinc-500 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  返回形象广场
                </Link>
              </div>
            </div>
            <MySubmissions items={items} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
