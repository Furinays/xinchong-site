"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DeleteSubmissionButton } from "./delete-submission-button";

export interface AdminGalleryItem {
  id: string;
  name: string;
  author: string;
  type: "sprite" | "l2";
  license: string;
  description: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  submittedBy: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  rejectReason: string | null;
  previewUrl: string;
  detailUrl: string;
}

export function AdminPanel({ items }: { items: AdminGalleryItem[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  const pending = items.filter((item) => item.status === "pending");
  const reviewed = items.filter((item) => item.status !== "pending");

  async function review(id: string, action: "approve" | "reject") {
    setBusyId(id);
    setMessage("");
    try {
      const res = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, reason: reasons[id] ?? "" }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setMessage(data?.error ?? `操作失败（${res.status}）`);
        return;
      }
      router.refresh();
    } catch {
      setMessage("网络异常，请稍后再试。");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-10">
      {message && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          {message}
        </p>
      )}

      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">待审核投稿</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              通过后会从私有桶复制到公开广场桶，并把状态改为 approved。
            </p>
          </div>
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
            {pending.length} 条
          </span>
        </div>

        {pending.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed border-zinc-300 px-5 py-10 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            现在没有待审核的投稿。
          </p>
        ) : (
          <ul className="mt-6 grid gap-5 lg:grid-cols-2">
            {pending.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="flex gap-4">
                  <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.previewUrl}
                      alt={`${item.name} 预览`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium">{item.name}</h3>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {item.author} · {item.type === "sprite" ? "雪碧图" : "立绘"} · {item.license}
                    </p>
                    <p className="mt-2 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">
                      {item.description || "（无简介）"}
                    </p>
                    <p className="mt-2 text-xs text-zinc-400">
                      投稿账号：{item.submittedBy || "未知"} · {item.createdAt}
                    </p>
                  </div>
                </div>

                <label className="mt-3 block text-xs text-zinc-500 dark:text-zinc-400">
                  驳回原因（可选）
                  <input
                    value={reasons[item.id] ?? ""}
                    onChange={(event) =>
                      setReasons((prev) => ({ ...prev, [item.id]: event.target.value }))
                    }
                    maxLength={200}
                    placeholder="例如：图片格式不符合要求"
                    className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </label>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void review(item.id, "approve")}
                    className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
                  >
                    {busyId === item.id ? "处理中…" : "通过并上线"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void review(item.id, "reject")}
                    className="rounded-full border border-red-300 px-4 py-2 text-xs font-medium text-red-600 hover:border-red-400 disabled:opacity-50 dark:border-red-900 dark:text-red-300"
                  >
                    驳回
                  </button>
                  <DeleteSubmissionButton
                    id={item.id}
                    name={item.name}
                    className="rounded-full border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-600 hover:border-zinc-400 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight">最近审核</h2>
        {reviewed.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">还没有审核记录。</p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {reviewed.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs ${
                    item.status === "approved"
                      ? "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-300"
                      : "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                  }`}
                >
                  {item.status === "approved" ? "已通过" : "已驳回"}
                </span>
                <span className="font-medium">{item.name}</span>
                <span className="text-zinc-500 dark:text-zinc-400">{item.author}</span>
                {item.status === "approved" ? (
                  <a href={item.detailUrl} className="text-xs underline underline-offset-4">
                    查看详情 →
                  </a>
                ) : item.rejectReason ? (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    原因：{item.rejectReason}
                  </span>
                ) : null}
                <span className="ml-auto text-xs text-zinc-400">
                  {item.reviewedBy || "—"} · {item.reviewedAt || "—"}
                </span>
                <DeleteSubmissionButton id={item.id} name={item.name} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
