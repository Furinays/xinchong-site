import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { reviewGalleryItem, type ReviewAction } from "@/lib/gallery-db";

interface ReviewBody {
  id?: unknown;
  action?: unknown;
  reason?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "请先登录管理员账号。" }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json({ ok: false, error: "只有管理员可以审核投稿。" }, { status: 403 });
  }

  let body: ReviewBody;
  try {
    body = (await request.json()) as ReviewBody;
  } catch {
    return NextResponse.json({ ok: false, error: "提交的数据读不出来。" }, { status: 400 });
  }

  const id = String(body.id ?? "").trim();
  const action = String(body.action ?? "");
  if (!id || (action !== "approve" && action !== "reject")) {
    return NextResponse.json({ ok: false, error: "审核参数不正确。" }, { status: 400 });
  }

  try {
    const result = await reviewGalleryItem({
      id,
      action: action as ReviewAction,
      reviewer: user.username,
      reason: typeof body.reason === "string" ? body.reason : "",
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    revalidatePath("/gallery");
    revalidatePath("/admin");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin] 审核失败：", error instanceof Error ? error.message : String(error));
    return NextResponse.json({ ok: false, error: "审核失败，请稍后再试。" }, { status: 500 });
  }
}
