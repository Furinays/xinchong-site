import { readFileSync } from "node:fs";
import { galleryArtFile, getGalleryItem, isValidGalleryId } from "@/lib/gallery";

/** 下载原始 PNG：字节与 public/gallery-art/<id>.png 完全一致 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;
  if (!isValidGalleryId(id) || !getGalleryItem(id)) {
    return new Response("Not Found", { status: 404 });
  }
  try {
    const file = readFileSync(galleryArtFile(id));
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
