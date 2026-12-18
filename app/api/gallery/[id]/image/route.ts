import { getSessionUser } from "@/lib/auth";
import { getDbGalleryRow } from "@/lib/gallery-db";
import { sbDownload, splitStoragePath } from "@/lib/supabase";

/** 投稿图片预览：管理员或作者本人可读；待审核/驳回从私有桶读。 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const user = await getSessionUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { id } = await context.params;
  try {
    const row = await getDbGalleryRow(id);
    if (!row) return new Response("Not Found", { status: 404 });
    if (user.role !== "admin" && row.submitted_by !== user.username) {
      return new Response("Forbidden", { status: 403 });
    }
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
