import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { GALLERY_LICENSES, isValidGalleryId } from "@/lib/gallery";
import { validateGalleryPng, type GalleryKind } from "@/lib/gallery-png";
import { isGalleryUploadConfigured, openGallerySubmission } from "@/lib/gallery-github";

const MAX_BYTES = 2 * 1024 * 1024;

/** 简单进程内限流：同一 IP 10 分钟最多 5 次。实例重启会重置，够课程项目用。 */
const recent = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;

function allow(ip: string): boolean {
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) {
    recent.set(ip, list);
    return false;
  }
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) {
    for (const [key, value] of recent) {
      if (!value.some((t) => now - t < WINDOW_MS)) recent.delete(key);
    }
  }
  return true;
}

function fail(error: string, status = 400): NextResponse {
  return NextResponse.json({ ok: false, error }, { status });
}

export async function POST(request: Request): Promise<NextResponse> {
  const ip =
    (request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unknown")
      .split(",")[0]
      .trim() || "unknown";
  if (!allow(ip)) return fail("投稿太频繁了，请过一会儿再试。", 429);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("提交的表单读不出来，请刷新页面再试。");
  }

  const file = form.get("file");
  if (!file || typeof file === "string") return fail("没有收到图片文件。");
  if (file.size === 0) return fail("文件是空的。");
  if (file.size > MAX_BYTES) return fail("图片太大了：最多 2 MB。");

  const name = String(form.get("name") ?? "").trim();
  const author = String(form.get("author") ?? "").trim();
  const type = String(form.get("type") ?? "");
  const license = String(form.get("license") ?? "");
  const desc = String(form.get("desc") ?? "").trim();
  const agree = String(form.get("agree") ?? "") === "true";

  if (!name) return fail("请填写形象名称。");
  if (Array.from(name).length > 20) return fail("名称最多 20 个字。");
  if (!author) return fail("请填写作者昵称。");
  if (Array.from(author).length > 20) return fail("作者昵称最多 20 个字。");
  if (type !== "sprite" && type !== "l2") return fail("请选择图片类型（立绘 / 雪碧图）。");
  if (!(GALLERY_LICENSES as readonly string[]).includes(license)) {
    return fail("请选择授权方式（原创 / 允许二改 / 禁止二改）。");
  }
  if (Array.from(desc).length > 100) return fail("简介最多 100 个字。");
  if (!agree) return fail("请先勾选授权声明。");

  const buffer = Buffer.from(await file.arrayBuffer());
  const validated = validateGalleryPng(buffer, type as GalleryKind);
  if (!validated.ok) return fail(validated.error);

  if (!isGalleryUploadConfigured()) {
    return fail(
      "投稿服务还没配置好（服务端缺少 GITHUB_TOKEN 环境变量）。请稍后再试，或者到 GitHub 仓库提 issue。",
      503,
    );
  }

  const id = "g" + Date.now().toString(36) + randomBytes(3).toString("hex");
  if (!isValidGalleryId(id)) return fail("生成投稿编号失败，请重试。", 500);

  const result = await openGallerySubmission({
    id,
    png: validated.clean,
    meta: {
      name,
      author,
      type: type as GalleryKind,
      license,
      desc,
      uploadedAt: new Date().toISOString().slice(0, 10),
    },
  });
  if (!result.ok) return fail(result.error, 502);
  return NextResponse.json({ ok: true, id, prUrl: result.prUrl }, { status: 201 });
}
