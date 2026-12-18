import type { GalleryItem, GalleryType } from "./gallery";
import type { GalleryLicense } from "./gallery";
import {
  isSupabaseConfigured,
  sbDelete,
  sbDownload,
  sbInsert,
  sbRemove,
  sbSelect,
  sbUpdate,
  sbUpload,
  splitStoragePath,
  storagePublicUrl,
} from "./supabase";
import { formatBeijingDate } from "./time";

/**
 * gallery_items 数据访问（P2-18）。
 * 所有函数只从服务端调用；公开列表必须显式过滤 status=approved。
 */

export interface GalleryRow {
  id: string;
  name: string;
  author: string;
  type: GalleryType;
  license: string | null;
  description: string | null;
  image_path: string;
  width: number | null;
  height: number | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
  submitted_by: string | null;
  reviewed_by: string | null;
  reject_reason: string | null;
  size_kb: number | null;
}

export interface PendingGallerySubmission {
  id: string;
  name: string;
  author: string;
  type: GalleryType;
  license: GalleryLicense;
  description: string;
  imagePath: string;
  width: number;
  height: number;
  sizeKB: number;
  submittedBy: string;
}

function rowToGalleryItem(row: GalleryRow): GalleryItem {
  const width = row.width ?? 0;
  const height = row.height ?? 0;
  let specs: string;
  if (row.type === "sprite") {
    const cell = width / 4;
    const rows = cell > 0 ? height / cell : 0;
    specs = `雪碧图 · ${rows} 行 × 4 列 · 每格 ${cell}×${cell}`;
  } else {
    specs = `立绘 · ${width}×${height}`;
  }
  return {
    id: row.id,
    name: row.name,
    author: row.author,
    type: row.type,
    license: row.license || "原创",
    desc: row.description ?? "",
    uploadedAt: formatBeijingDate(row.created_at),
    imageUrl: storagePublicUrl(row.image_path),
    downloadUrl: `/api/gallery/${row.id}/download`,
    detailUrl: `/gallery/${row.id}`,
    specs,
    width,
    height,
    sizeKB: Math.max(1, row.size_kb ?? 1),
    source: "db",
    storagePath: row.image_path,
  };
}

export async function listApprovedDbGalleryItems(): Promise<GalleryItem[]> {
  if (!isSupabaseConfigured()) return [];
  const rows = await sbSelect<GalleryRow>(
    "gallery_items",
    "status=eq.approved&select=*&order=created_at.desc",
  );
  return rows.map(rowToGalleryItem);
}

export async function getApprovedDbGalleryItem(id: string): Promise<GalleryItem | null> {
  if (!isSupabaseConfigured()) return null;
  const rows = await sbSelect<GalleryRow>(
    "gallery_items",
    `id=eq.${encodeURIComponent(id)}&status=eq.approved&select=*`,
  );
  return rows[0] ? rowToGalleryItem(rows[0]) : null;
}

/** 管理员/服务端内部使用：允许读取任意状态。 */
export async function getDbGalleryRow(id: string): Promise<GalleryRow | null> {
  if (!isSupabaseConfigured()) return null;
  const rows = await sbSelect<GalleryRow>(
    "gallery_items",
    `id=eq.${encodeURIComponent(id)}&select=*`,
  );
  return rows[0] ?? null;
}

export async function listDbGalleryRows(): Promise<GalleryRow[]> {
  if (!isSupabaseConfigured()) return [];
  return sbSelect<GalleryRow>("gallery_items", "select=*&order=created_at.desc");
}

/** 我的投稿：按投稿账号查。 */
export async function listDbGalleryRowsByUser(username: string): Promise<GalleryRow[]> {
  if (!isSupabaseConfigured()) return [];
  return sbSelect<GalleryRow>(
    "gallery_items",
    `submitted_by=eq.${encodeURIComponent(username)}&select=*&order=created_at.desc`,
  );
}

/** 删除一条投稿：同时清掉 Storage 里的原图（公开桶或私有桶）。 */
export async function deleteGalleryItem(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = await getDbGalleryRow(id);
  if (!row) return { ok: false, error: "没有找到这条投稿。" };

  const { bucket, path } = splitStoragePath(row.image_path);
  if (bucket === "gallery-art" || bucket === "gallery-pending") {
    await sbRemove(bucket, path).catch(() => {});
  }
  await sbDelete("gallery_items", `id=eq.${encodeURIComponent(id)}`);
  return { ok: true };
}

export async function insertPendingGallerySubmission(input: PendingGallerySubmission): Promise<void> {
  await sbInsert("gallery_items", {
    id: input.id,
    name: input.name,
    author: input.author,
    type: input.type,
    license: input.license,
    description: input.description || null,
    image_path: input.imagePath,
    width: input.width,
    height: input.height,
    status: "pending",
    size_kb: input.sizeKB,
    submitted_by: input.submittedBy,
  });
}

export type ReviewAction = "approve" | "reject";

export async function reviewGalleryItem(input: {
  id: string;
  action: ReviewAction;
  reviewer: string;
  reason?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = await getDbGalleryRow(input.id);
  if (!row) return { ok: false, error: "没有找到这条投稿。" };
  if (row.status !== "pending") return { ok: false, error: "这条投稿已经处理过了。" };

  const now = new Date().toISOString();
  if (input.action === "approve") {
    const { bucket, path } = splitStoragePath(row.image_path);
    if (bucket !== "gallery-pending") {
      return { ok: false, error: "投稿文件不在待审核桶里，无法通过。" };
    }
    let bytes: Buffer;
    try {
      bytes = await sbDownload(bucket, path);
    } catch {
      return { ok: false, error: "读取待审核图片失败，请稍后再试。" };
    }
    try {
      await sbUpload("gallery-art", path, bytes, "image/png");
    } catch {
      return { ok: false, error: "写入公开图片桶失败，请稍后再试。" };
    }
    await sbUpdate("gallery_items", `id=eq.${encodeURIComponent(input.id)}`, {
      status: "approved",
      image_path: `gallery-art/${path}`,
      reviewed_at: now,
      reviewed_by: input.reviewer,
      reject_reason: null,
    });
    // 公开桶写入成功后再清理待审核文件；清理失败不影响上线。
    await sbRemove(bucket, path).catch(() => {});
    return { ok: true };
  }

  const reason = (input.reason ?? "").trim().slice(0, 200);
  await sbUpdate("gallery_items", `id=eq.${encodeURIComponent(input.id)}`, {
    status: "rejected",
    reviewed_at: now,
    reviewed_by: input.reviewer,
    reject_reason: reason || null,
  });
  return { ok: true };
}
