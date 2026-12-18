import { getGalleryItem, listGalleryItems, type GalleryItem } from "./gallery";
import {
  getApprovedDbGalleryItem,
  listApprovedDbGalleryItems,
} from "./gallery-db";
import { isSupabaseConfigured } from "./supabase";

/**
 * 画廊公开读取：仓库里的官方 3 条 + Supabase 里 approved 的投稿合并。
 * 数据库不可用时回退到官方内容，页面不会白屏。
 */

function sortItems(items: GalleryItem[]): GalleryItem[] {
  return items.sort((a, b) => {
    if (a.uploadedAt !== b.uploadedAt) return a.uploadedAt < b.uploadedAt ? 1 : -1;
    return a.name.localeCompare(b.name, "zh-CN");
  });
}

export async function listGalleryItemsMerged(): Promise<GalleryItem[]> {
  const official = listGalleryItems();
  if (!isSupabaseConfigured()) return official;
  try {
    const dbItems = await listApprovedDbGalleryItems();
    const seen = new Set(official.map((item) => item.id));
    return sortItems([...official, ...dbItems.filter((item) => !seen.has(item.id))]);
  } catch (error) {
    console.error(
      "[gallery] 读取 Supabase 列表失败，回退官方内容：",
      error instanceof Error ? error.message : String(error),
    );
    return official;
  }
}

export async function getGalleryItemMerged(id: string): Promise<GalleryItem | null> {
  const official = getGalleryItem(id);
  if (official) return official;
  if (!isSupabaseConfigured()) return null;
  try {
    return await getApprovedDbGalleryItem(id);
  } catch (error) {
    console.error(
      "[gallery] 读取 Supabase 详情失败：",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}
