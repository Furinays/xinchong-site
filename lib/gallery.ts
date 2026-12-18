import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { readPngInfo, type GalleryKind } from "./gallery-png";

/**
 * 形象广场的数据层（P2-16）。
 *
 * 内容就在仓库里，不需要数据库：
 * - content/gallery/<id>.json   元数据
 * - public/gallery-art/<id>.png 原始 PNG（下载 / 预览都用它）
 *
 * 投稿走 PR（见 lib/gallery-github.ts），合并后 Render/Vercel 自动重新部署。
 */

export type GalleryType = GalleryKind;

export const GALLERY_LICENSES = ["原创", "允许二改", "禁止二改"] as const;
export type GalleryLicense = (typeof GALLERY_LICENSES)[number];

interface GalleryMetaFile {
  name?: unknown;
  author?: unknown;
  type?: unknown;
  license?: unknown;
  desc?: unknown;
  uploadedAt?: unknown;
}

export interface GalleryItem {
  id: string;
  name: string;
  author: string;
  type: GalleryType;
  license: string;
  desc: string;
  uploadedAt: string;
  /** 预览图地址（/gallery-art/<id>.png） */
  imageUrl: string;
  /** 原图下载地址（带 Content-Disposition 的 API 路由） */
  downloadUrl: string;
  detailUrl: string;
  /** 给人看的规格，例如「雪碧图 · 4 列 × 9 行 · 每格 128×128」 */
  specs: string;
  width: number;
  height: number;
  sizeKB: number;
  /** 数据来源：仓库静态内容或 Supabase gallery_items。 */
  source?: "static" | "db";
  /** Supabase Storage 里的对象路径（仅数据库来源的条目有）。 */
  storagePath?: string;
}

const CONTENT_DIR = join(process.cwd(), "content", "gallery");
const ART_DIR = join(process.cwd(), "public", "gallery-art");

export function isValidGalleryId(id: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,63}$/.test(id);
}

export function galleryArtFile(id: string): string {
  return join(ART_DIR, `${id}.png`);
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function readItem(id: string): GalleryItem | null {
  if (!isValidGalleryId(id)) return null;
  const metaPath = join(CONTENT_DIR, `${id}.json`);
  const artPath = galleryArtFile(id);
  if (!existsSync(metaPath) || !existsSync(artPath)) return null;

  try {
    const meta = JSON.parse(readFileSync(metaPath, "utf8")) as GalleryMetaFile;
    const name = text(meta.name, 20);
    const author = text(meta.author, 20);
    const type: GalleryType = meta.type === "l2" ? "l2" : "sprite";
    const license = text(meta.license, 12) || "原创";
    const desc = text(meta.desc, 100);
    const uploadedAt = text(meta.uploadedAt, 20);
    if (!name || !author) return null;

    const png = readFileSync(artPath);
    const info = readPngInfo(png);
    if (!info) return null;
    const sizeKB = Math.max(1, Math.round(statSync(artPath).size / 1024));

    let specs: string;
    if (type === "sprite") {
      const cell = info.width / 4;
      const rows = cell > 0 ? info.height / cell : 0;
      specs = `雪碧图 · ${rows} 行 × 4 列 · 每格 ${cell}×${cell}`;
    } else {
      specs = `立绘 · ${info.width}×${info.height}`;
    }

    return {
      id,
      name,
      author,
      type,
      license,
      desc,
      uploadedAt,
      imageUrl: `/gallery-art/${id}.png`,
      downloadUrl: `/api/gallery/${id}/download`,
      detailUrl: `/gallery/${id}`,
      specs,
      width: info.width,
      height: info.height,
      sizeKB,
    };
  } catch {
    return null;
  }
}

/** 全部形象（按上传时间倒序，再按名字排） */
export function listGalleryItems(): GalleryItem[] {
  if (!existsSync(CONTENT_DIR)) return [];
  return readdirSync(CONTENT_DIR)
    .filter((file) => file.endsWith(".json"))
    .map((file) => readItem(file.slice(0, -".json".length)))
    .filter((item): item is GalleryItem => item !== null)
    .sort((a, b) => {
      if (a.uploadedAt !== b.uploadedAt) return a.uploadedAt < b.uploadedAt ? 1 : -1;
      return a.name.localeCompare(b.name, "zh-CN");
    });
}

export function getGalleryItem(id: string): GalleryItem | null {
  return readItem(id);
}

export function galleryTypeLabel(type: GalleryType): string {
  return type === "sprite" ? "雪碧图" : "立绘";
}
