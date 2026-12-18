import { getSessionUser } from "@/lib/auth";
import { getDbGalleryRow } from "@/lib/gallery-db";
import { sbDownload, splitStoragePath } from "@/lib/supabase";

/** 管理员预览待审核/已驳回图片：从私有桶读取，不把文件 URL 暴露给浏览器。 */
export async function GET(request: Request): Promise<Response> {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return new Response("Forbidden", { status: 403 });
  }
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return new Response("Not Found", { status: 404 });
  try {
    const row = await getDbGalleryRow(id);
    if (!row) return new Response("Not Found", { status: 404 });
    const { bucket, path } = splitStoragePath(row.image_path);
    if (bucket !== "gallery-pending" && bucket !== "gallery-art") {
      return new Response("Not Found", { status: 404 });
    }
    const bytes = await sbDownload(bucket, path);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
