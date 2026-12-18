import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { GalleryHeader } from "@/components/gallery-header";
import { SiteFooter } from "@/components/site-footer";
import { AdminPanel, type AdminGalleryItem } from "@/components/admin-review";
import { getSessionUser } from "@/lib/auth";
import { listDbGalleryRows } from "@/lib/gallery-db";
import { storagePublicUrl } from "@/lib/supabase";
import { formatBeijingDateTime } from "@/lib/time";

export const instant = false;

export const metadata: Metadata = {
  title: "芯宠 · 投稿管理",
  description: "芯宠形象广场的投稿审核后台。",
};

export default async function AdminPage() {
  await connection();
  const user = await getSessionUser();

  if (!user) {
    return (
      <>
        <GalleryHeader />
        <main className="flex-1">
          <section className="px-5 py-12 sm:px-8">
            <div className="mx-auto max-w-lg rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
              <h1 className="text-xl font-semibold tracking-tight">投稿管理</h1>
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                请先登录管理员账号，再查看投稿审核列表。
              </p>
              <Link
                href="/login?next=/admin"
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

  if (user.role !== "admin") {
    return (
      <>
        <GalleryHeader />
        <main className="flex-1">
          <section className="px-5 py-12 sm:px-8">
            <div className="mx-auto max-w-lg rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
              <h1 className="text-xl font-semibold tracking-tight">没有权限</h1>
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                当前账号 @{user.username} 不是管理员，不能进入投稿审核后台。
              </p>
              <Link href="/gallery" className="mt-5 inline-block text-sm underline underline-offset-4">
                返回形象广场
              </Link>
            </div>
          </section>
        </main>
        <SiteFooter />
      </>
    );
  }

  const rows = await listDbGalleryRows();
  const items: AdminGalleryItem[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    author: row.author,
    type: row.type,
    license: row.license || "原创",
    description: row.description ?? "",
    status: row.status,
    createdAt: formatBeijingDateTime(row.created_at),
    submittedBy: row.submitted_by,
    reviewedAt: formatBeijingDateTime(row.reviewed_at) || null,
    reviewedBy: row.reviewed_by,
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
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">投稿管理</h1>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  管理员 @{user.username}：审核通过后形象会出现在广场，并可被所有人下载。时间均按北京时间显示。
                </p>
              </div>
              <Link
                href="/gallery"
                className="text-sm text-zinc-500 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                返回形象广场
              </Link>
            </div>
            <div className="mt-8">
              <AdminPanel items={items} />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
