import type { GalleryType } from "./gallery";

/**
 * 形象投稿 → GitHub PR（P2-17）。
 *
 * 服务端收到校验通过的图片后，用 GitHub API 在 xinchong-site 仓库新建一个分支，
 * 提交 PNG + meta.json，再开一个 PR。**合并 PR 即上线**，审核也在 PR 里做。
 *
 * 环境变量（配在 Render / Vercel 的服务端，绝不能进前端）：
 * - GALLERY_GITHUB_TOKEN  有仓库 Contents + Pull requests 写权限的 token（必填）
 * - GALLERY_GITHUB_REPO   目标仓库，默认 kleigsm/xinchong-site
 * - GALLERY_GITHUB_BASE   目标分支，默认 main
 */

const API = "https://api.github.com";

export interface GallerySubmissionMeta {
  name: string;
  author: string;
  type: GalleryType;
  license: string;
  desc: string;
  uploadedAt: string;
}

export interface GallerySubmission {
  id: string;
  png: Buffer;
  meta: GallerySubmissionMeta;
}

interface GhResult {
  ok: boolean;
  status: number;
  data: unknown;
}

function config(): { token: string; repo: string; base: string } {
  return {
    token: process.env.GALLERY_GITHUB_TOKEN || process.env.GITHUB_TOKEN || "",
    repo: process.env.GALLERY_GITHUB_REPO || "kleigsm/xinchong-site",
    base: process.env.GALLERY_GITHUB_BASE || "main",
  };
}

export function isGalleryUploadConfigured(): boolean {
  const { token, repo } = config();
  return Boolean(token) && /^[\w.-]+\/[\w.-]+$/.test(repo);
}

async function github(
  token: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<GhResult> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "xinchong-site-gallery",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

function ghMessage(data: unknown): string {
  if (data && typeof data === "object" && "message" in data) {
    return String((data as { message: unknown }).message);
  }
  return "";
}

export async function openGallerySubmission(
  input: GallerySubmission,
): Promise<{ ok: true; prUrl: string } | { ok: false; error: string }> {
  const { token, repo, base } = config();
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    return {
      ok: false,
      error:
        "投稿服务还没配置好（服务端缺少 GITHUB_TOKEN 环境变量）。请稍后再试，或者到 GitHub 仓库提 issue。",
    };
  }

  const { id, png, meta } = input;
  const branch = `gallery-upload/${id}`;
  const typeLabel = meta.type === "sprite" ? "雪碧图" : "立绘";

  try {
    // 1) 取 base 分支当前 sha
    const ref = await github(token, "GET", `/repos/${repo}/git/ref/heads/${base}`);
    if (!ref.ok) {
      console.error(`[gallery] 读取 ${repo} 的 ${base} 失败：${ref.status} ${ghMessage(ref.data)}`);
      return { ok: false, error: "投稿服务暂时不可用（读取仓库失败），请稍后再试。" };
    }
    const sha = (ref.data as { object?: { sha?: string } })?.object?.sha;
    if (!sha) {
      return { ok: false, error: "投稿服务暂时不可用（仓库分支信息异常），请稍后再试。" };
    }

    // 2) 新建投稿分支
    const created = await github(token, "POST", `/repos/${repo}/git/refs`, {
      ref: `refs/heads/${branch}`,
      sha,
    });
    if (!created.ok) {
      console.error(`[gallery] 创建分支失败：${created.status} ${ghMessage(created.data)}`);
      return { ok: false, error: "提交失败（创建投稿分支失败），请稍后再试。" };
    }

    // 3) 提交 PNG 与 meta.json
    const pngCommit = await github(
      token,
      "PUT",
      `/repos/${repo}/contents/public/gallery-art/${id}.png`,
      {
        message: `gallery: 投稿「${meta.name}」（${meta.author}）`,
        content: png.toString("base64"),
        branch,
      },
    );
    if (!pngCommit.ok) {
      console.error(`[gallery] 提交图片失败：${pngCommit.status} ${ghMessage(pngCommit.data)}`);
      return { ok: false, error: "提交失败（上传图片到仓库失败），请稍后再试。" };
    }

    const metaFile = `${JSON.stringify(meta, null, 2)}\n`;
    const metaCommit = await github(
      token,
      "PUT",
      `/repos/${repo}/contents/content/gallery/${id}.json`,
      {
        message: `gallery: 投稿「${meta.name}」元数据`,
        content: Buffer.from(metaFile, "utf8").toString("base64"),
        branch,
      },
    );
    if (!metaCommit.ok) {
      console.error(`[gallery] 提交元数据失败：${metaCommit.status} ${ghMessage(metaCommit.data)}`);
      return { ok: false, error: "提交失败（写入形象信息失败），请稍后再试。" };
    }

    // 4) 开 PR，等负责人审核合并
    const body = [
      "## 新投稿",
      "",
      `- **名称**：${meta.name}`,
      `- **作者**：${meta.author}`,
      `- **类型**：${typeLabel}`,
      `- **授权**：${meta.license}`,
      `- **简介**：${meta.desc || "（无）"}`,
      `- **投稿时间**：${meta.uploadedAt}`,
      "",
      "文件：",
      `- \`public/gallery-art/${id}.png\`（原始 PNG）`,
      `- \`content/gallery/${id}.json\`（元数据）`,
      "",
      "## 审核清单",
      "",
      "- [ ] 内容合规（不侵权、无不雅内容）",
      "- [ ] 与表单填写一致",
      "- [ ] 合并后自动上线（Render / Vercel）",
      "",
      "> 由官网「形象投稿」表单自动创建。",
    ].join("\n");

    const pr = await github(token, "POST", `/repos/${repo}/pulls`, {
      title: `[形象投稿] ${meta.name} · ${meta.author}`,
      head: branch,
      base,
      body,
    });
    if (!pr.ok) {
      console.error(`[gallery] 创建 PR 失败：${pr.status} ${ghMessage(pr.data)}`);
      return { ok: false, error: "提交失败（创建审核 PR 失败），请稍后再试。" };
    }
    const prUrl = (pr.data as { html_url?: string })?.html_url ?? "";
    return { ok: true, prUrl };
  } catch (error) {
    console.error(`[gallery] 投稿异常：${String(error)}`);
    return { ok: false, error: "投稿提交失败（服务异常），请稍后再试。" };
  }
}
