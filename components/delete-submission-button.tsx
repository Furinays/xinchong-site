"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteSubmissionButton({
  id,
  name,
  className = "",
  redirectTo,
}: {
  id: string;
  name: string;
  className?: string;
  /** 删除后跳转（详情页用）；不传则刷新当前页面。 */
  redirectTo?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (!window.confirm(`确定删除「${name}」吗？删除后不可恢复。`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/gallery/${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        window.alert(data?.error ?? `删除失败（${res.status}），请稍后再试。`);
        return;
      }
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    } catch {
      window.alert("网络异常，请稍后再试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void onDelete()}
      className={
        className ||
        "text-xs text-red-600 underline underline-offset-4 hover:text-red-700 disabled:opacity-50 dark:text-red-400"
      }
    >
      {busy ? "删除中…" : "删除"}
    </button>
  );
}
