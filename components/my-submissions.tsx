"use client";

import Link from "next/link";
import { DeleteSubmissionButton } from "./delete-submission-button";

export interface MySubmissionItem {
  id: string;
  name: string;
  author: string;
  type: "sprite" | "l2";
  license: string;
  description: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  reviewedAt: string | null;
  rejectReason: string | null;
  previewUrl: string;
  detailUrl: string;
}

const STATUS_LABEL: Record<MySubmissionItem["status"], string> = {
  pending: "待审核",
  approved: "已通过",
  rejected: "已驳回",
};

const STATUS_CLASS: Record<MySubmissionItem["status"], string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  approved: "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-300",
  rejected: "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",
};

export function MySubmissions({ items }: { items: MySubmissionItem[] }) {
  if (items.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 px-6 py-14 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
        你还没有投稿过形象。
        <div className="mt-4">
          <Link href="/gallery/upload" className="font-medium text-zinc-900 underline underline-offset-4 dark:text-zinc-50">
            去投稿
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ul className="mt-8 grid gap-5 lg:grid-cols-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex gap-4 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950"
        >
          <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.previewUrl} alt={`${item.name} 预览`} className="h-full w-full object-contain" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-medium">{item.name}</h2>
              <span className={`rounded-full px-2.5 py-0.5 text-xs ${STATUS_CLASS[item.status]}`}>
                {STATUS_LABEL[item.status]}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {item.author} · {item.type === "sprite" ? "雪碧图" : "立绘"} · {item.license}
            </p>
            <p className="mt-2 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">
              {item.description || "（无简介）"}
            </p>
            <p className="mt-2 text-xs text-zinc-400">投稿时间：{item.createdAt}（北京时间）</p>
            {item.status === "rejected" && item.rejectReason && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">驳回原因：{item.rejectReason}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
              {item.status === "approved" && (
                <Link href={item.detailUrl} className="underline underline-offset-4">
                  查看详情 →
                </Link>
              )}
              <DeleteSubmissionButton id={item.id} name={item.name} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
