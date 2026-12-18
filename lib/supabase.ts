/**
 * Supabase REST / Storage 访问层（仅服务端使用）。
 *
 * 只在服务端用 service_role key 调用 Supabase：
 * - 渲染层不能直连数据库；
 * - service_role 会绕过 RLS，所以公开查询必须自己带上 status=approved 过滤；
 * - 密钥只从环境变量读取，不写进日志，不返回给浏览器。
 */

const SUPABASE_URL = (process.env.SUPABASE_URL ?? "").replace(/\/+$/, "");
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export class SupabaseRequestError extends Error {
  status: number;
  body: string;

  constructor(status: number, message: string, body = "") {
    super(message);
    this.name = "SupabaseRequestError";
    this.status = status;
    this.body = body;
  }
}

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SERVICE_ROLE_KEY);
}

/** 当前投稿走哪条后端：显式 GALLERY_BACKEND=github 时保留旧 PR 路径，否则配了 Supabase 就走新路径。 */
export function galleryBackend(): "supabase" | "github" {
  if (process.env.GALLERY_BACKEND === "github") return "github";
  return isSupabaseConfigured() ? "supabase" : "github";
}

function ensureConfigured(): void {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    throw new SupabaseRequestError(503, "Supabase 服务端环境变量还没有配置");
  }
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    apikey: SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    ...extra,
  };
}

async function responseText(res: Response): Promise<string> {
  try {
    return (await res.text()).slice(0, 500);
  } catch {
    return "";
  }
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  ensureConfigured();
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: authHeaders(init.headers as Record<string, string> | undefined),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await responseText(res);
    throw new SupabaseRequestError(
      res.status,
      `Supabase 请求失败（${res.status}）：${body || "无响应内容"}`,
      body,
    );
  }
  return res;
}

function restHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return authHeaders({ "Content-Type": "application/json", ...extra });
}

/** PostgREST 查询：query 形如 "status=eq.approved&select=*" */
export async function sbSelect<T>(table: string, query: string): Promise<T[]> {
  const res = await request(`/rest/v1/${table}?${query}`, {
    headers: authHeaders(),
  });
  return (await res.json()) as T[];
}

export async function sbInsert<T>(table: string, row: unknown): Promise<T[]> {
  const res = await request(`/rest/v1/${table}`, {
    method: "POST",
    headers: restHeaders({ Prefer: "return=representation" }),
    body: JSON.stringify(row),
  });
  const text = await res.text();
  return text ? (JSON.parse(text) as T[]) : [];
}

export async function sbUpdate<T>(table: string, filter: string, patch: unknown): Promise<T[]> {
  const res = await request(`/rest/v1/${table}?${filter}`, {
    method: "PATCH",
    headers: restHeaders({ Prefer: "return=representation" }),
    body: JSON.stringify(patch),
  });
  const text = await res.text();
  return text ? (JSON.parse(text) as T[]) : [];
}

export async function sbDelete(table: string, filter: string): Promise<void> {
  await request(`/rest/v1/${table}?${filter}`, { method: "DELETE" });
}

function encodeStoragePath(path: string): string {
  return path
    .split("/")
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join("/");
}

export function splitStoragePath(imagePath: string): { bucket: string; path: string } {
  const cleaned = imagePath.replace(/^\/+/, "");
  const slash = cleaned.indexOf("/");
  if (slash > 0) {
    return { bucket: cleaned.slice(0, slash), path: cleaned.slice(slash + 1) };
  }
  return { bucket: "gallery-art", path: cleaned };
}

export function storagePublicUrl(imagePath: string): string {
  const { bucket, path } = splitStoragePath(imagePath);
  return `${SUPABASE_URL}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodeStoragePath(path)}`;
}

export async function sbUpload(
  bucket: string,
  path: string,
  bytes: Uint8Array,
  contentType: string,
  upsert = false,
): Promise<void> {
  await request(`/storage/v1/object/${encodeURIComponent(bucket)}/${encodeStoragePath(path)}`, {
    method: "POST",
    headers: authHeaders({
      "Content-Type": contentType,
      "x-upsert": upsert ? "true" : "false",
    }),
    body: Buffer.from(bytes),
  });
}

export async function sbDownload(bucket: string, path: string): Promise<Buffer> {
  const res = await request(`/storage/v1/object/${encodeURIComponent(bucket)}/${encodeStoragePath(path)}`, {
    headers: authHeaders(),
  });
  return Buffer.from(await res.arrayBuffer());
}

export async function sbRemove(bucket: string, path: string): Promise<void> {
  await request(`/storage/v1/object/${encodeURIComponent(bucket)}/${encodeStoragePath(path)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}
