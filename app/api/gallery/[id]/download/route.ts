import { readFileSync } from "node:fs";
import { galleryArtFile, isValidGalleryId } from "@/lib/gallery";
import { getGalleryItemMerged } from "@/lib/gallery-server";
import { sbDownload, splitStoragePath } from "@/lib/supabase";

/** 下载原始 PNG：静态官方内容读仓库文件，Supabase 投稿从 Storage 读取。 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;
  if (!isValidGalleryId(id)) return new Response("Not Found", { status: 404 });

  const item = await getGalleryItemMerged(id);
  if (!item) return new Response("Not Found", { status: 404 });

  try {
    let file: Buffer;
    if (item.source === "db" && item.storagePath) {
      const { bucket, path } = splitStoragePath(item.storagePath);
      file = await sbDownload(bucket, path);
    } else {
      file = readFileSync(galleryArtFile(id));
    }
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="xinchong-${id}.png"`,
        "Content-Length": String(file.length),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
