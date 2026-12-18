import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { deleteGalleryItem, getDbGalleryRow } from "@/lib/gallery-db";

/** 删除投稿：作者可删自己的，管理员可删所有人的；官方静态内容不在 gallery_items 里，删不到。 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "请先登录。" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const row = await getDbGalleryRow(id);
    if (!row) {
      return NextResponse.json({ ok: false, error: "没有找到这条投稿。" }, { status: 404 });
    }
    if (user.role !== "admin" && row.submitted_by !== user.username) {
      return NextResponse.json({ ok: false, error: "没有权限删除这条投稿。" }, { status: 403 });
    }
    const result = await deleteGalleryItem(id);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    revalidatePath("/gallery");
    revalidatePath("/admin");
    revalidatePath("/my-submissions");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[gallery] 删除投稿失败：", error instanceof Error ? error.message : String(error));
    return NextResponse.json({ ok: false, error: "删除失败，请稍后再试。" }, { status: 500 });
  }
}
