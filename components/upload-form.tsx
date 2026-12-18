"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

const MAX_BYTES = 2 * 1024 * 1024;
const LICENSES = ["原创", "允许二改", "禁止二改"] as const;

type GalleryType = "sprite" | "l2";

interface SubmitResult {
  ok: boolean;
  id?: string;
  prUrl?: string;
  pending?: boolean;
  error?: string;
}

function describeKind(width: number, height: number): { kind: GalleryType; hint: string } {
  if (
    width % 4 === 0 &&
    width > 0 &&
    height > 0 &&
    height % (width / 4) === 0 &&
    [4, 5, 9].includes(height / (width / 4)) &&
    width / 4 >= 64 &&
    width / 4 <= 256
  ) {
    const rows = height / (width / 4);
    return {
      kind: "sprite",
      hint: `看起来是雪碧图（4 列 × ${rows} 行，每格 ${width / 4}px）`,
    };
  }
  return { kind: "l2", hint: "看起来是单张立绘" };
}

export function UploadForm({ defaultAuthor = "" }: { defaultAuthor?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [kind, setKind] = useState<GalleryType>("l2");
  const [kindHint, setKindHint] = useState("选一张 PNG（透明背景）后会自动判断类型，也可以手动改。");
  const [name, setName] = useState("");
  const [author, setAuthor] = useState(defaultAuthor);
  const [license, setLicense] = useState<string>("原创");
  const [desc, setDesc] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SubmitResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function onPickFile(selected: File | null) {
    setError("");
    setResult(null);
    if (!selected) {
      setFile(null);
      setPreview("");
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("图片太大了：最多 2 MB。");
      setFile(null);
      setPreview("");
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    try {
      const bitmap = await createImageBitmap(selected);
      const { kind: nextKind, hint } = describeKind(bitmap.width, bitmap.height);
      bitmap.close();
      setKind(nextKind);
      setKindHint(`${hint}（${bitmap.width}×${bitmap.height}）`);
    } catch {
      setKindHint("这张图片读不出尺寸，提交时会被校验拒绝。");
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResult(null);

    if (!file) {
      setError("先选一张 PNG 图片。");
      return;
    }
    if (!name.trim()) {
      setError("请填写形象名称。");
      return;
    }
    if (!author.trim()) {
      setError("请填写作者昵称（匿名投稿也要留个名字）。");
      return;
    }
    if (!agree) {
      setError("请先勾选授权声明。");
      return;
    }

    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("name", name.trim());
      form.append("author", author.trim());
      form.append("type", kind);
      form.append("license", license);
      form.append("desc", desc.trim());
      form.append("agree", agree ? "true" : "");
      const res = await fetch("/api/gallery/upload", { method: "POST", body: form });
      const data = (await res.json().catch(() => null)) as SubmitResult | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? `提交失败（${res.status}），请稍后再试。`);
        return;
      }
      setResult(data);
      setName("");
      setAuthor(defaultAuthor);
      setDesc("");
      setAgree(false);
      setFile(null);
      setPreview("");
      setKindHint("已提交。想再投一张就重新选图。");
      if (fileInput.current) fileInput.current.value = "";
    } catch {
      setError("提交失败：网络异常，请稍后再试。");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900";
  const labelClass = "block text-sm";

  return (
    <div className="grid gap-8 sm:grid-cols-[minmax(0,320px)_1fr] sm:items-start">
      <div className="rounded-3xl border border-zinc-200 p-5 dark:border-zinc-800">
        <div
          role="img"
          aria-label={file ? "已选图片预览" : "还没有选图片"}
          className="grid aspect-square w-full place-items-center rounded-2xl bg-zinc-100 bg-no-repeat dark:bg-zinc-900"
          style={
            preview
              ? kind === "sprite"
                ? {
                    backgroundImage: `url("${preview}")`,
                    backgroundSize: "400% auto",
                    backgroundPosition: "0 0",
                  }
                : {
                    backgroundImage: `url("${preview}")`,
                    backgroundSize: "contain",
                    backgroundPosition: "center",
                  }
              : undefined
          }
        >
          {!preview && <span className="text-xs text-zinc-400">还没有选图</span>}
        </div>
        <p className="mt-3 text-center text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          {kindHint}
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <label className={labelClass}>
          图片（PNG，透明背景，≤ 2 MB）
          <input
            ref={fileInput}
            type="file"
            accept="image/png"
            onChange={(event) => void onPickFile(event.target.files?.[0] ?? null)}
            className="mt-1.5 block w-full cursor-pointer rounded-xl border border-dashed border-zinc-300 p-3 text-sm text-zinc-600 file:mr-3 file:rounded-full file:border-0 file:bg-zinc-900 file:px-4 file:py-1.5 file:text-xs file:font-medium file:text-white dark:border-zinc-700 dark:text-zinc-300 dark:file:bg-zinc-50 dark:file:text-zinc-900"
          />
        </label>

        <fieldset>
          <legend className="text-sm">类型</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["l2", "立绘（单张，程序自动做动作）"],
                ["sprite", "雪碧图（4 列，4 / 5 / 9 行）"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs transition-colors ${
                  kind === value
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
                    : "border-zinc-300 text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="type"
                  value={value}
                  checked={kind === value}
                  onChange={() => setKind(value)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className={labelClass}>
            名称（最多 20 字）
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={20}
              required
              placeholder="比如：樱花猫"
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            作者昵称（最多 20 字）
            <input
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              maxLength={20}
              required
              placeholder="署名会显示在广场上"
              className={inputClass}
            />
          </label>
        </div>

        <label className={labelClass}>
          授权方式
          <select
            value={license}
            onChange={(event) => setLicense(event.target.value)}
            className={inputClass}
          >
            {LICENSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <span className="mt-1.5 block text-xs text-zinc-500 dark:text-zinc-400">
            「原创」= 你的原创作品；「允许二改」= 别人可以改；「禁止二改」= 只能原样使用。
          </span>
        </label>

        <label className={labelClass}>
          简介（可选，最多 100 字）
          <textarea
            value={desc}
            onChange={(event) => setDesc(event.target.value)}
            maxLength={100}
            rows={3}
            placeholder="一句话介绍这个形象"
            className={inputClass}
          />
        </label>

        <label className="flex items-start gap-2.5 rounded-xl border border-zinc-200 p-3.5 text-xs leading-relaxed text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={agree}
            onChange={(event) => setAgree(event.target.checked)}
            className="mt-0.5"
          />
          <span>
            我确认这张图片是原创作品，或我有权分享它，并同意按所选授权方式<strong>公开</strong>发布：
            上传后它会出现在形象广场，任何人都能下载。我也确认其中没有个人照片、他人作品或不雅内容。
          </span>
        </label>

        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}
        {result?.ok && (
          <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300">
            {result.prUrl
              ? "已提交投稿，等待审核 PR 合并后上线。"
              : "已投稿，等待管理员审核。审核通过后会出现在形象广场里。"}
            {result.prUrl && (
              <>
                {" "}
                <a
                  href={result.prUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  查看审核 PR
                </a>
              </>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-zinc-900 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {busy ? "正在提交…" : "提交投稿"}
          </button>
          <span className="text-xs text-zinc-400">登录后投稿；管理员审核通过后上线。</span>
        </div>
      </form>
    </div>
  );
}
