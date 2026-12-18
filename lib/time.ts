/**
 * 官网页面统一按北京时间展示。
 * Supabase / Postgres 存的是带时区的 ISO 字符串（UTC），直接截取字符串会差 8 小时。
 */

const BEIJING_TZ = "Asia/Shanghai";

const formatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: BEIJING_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function parts(iso: string | null | undefined): Record<string, string> | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
}

/** 例如 2026-12-18 21:28（北京时间） */
export function formatBeijingDateTime(iso: string | null | undefined): string {
  const p = parts(iso);
  if (!p) return "";
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

/** 例如 2026-12-18（北京时间） */
export function formatBeijingDate(iso: string | null | undefined): string {
  const p = parts(iso);
  if (!p) return "";
  return `${p.year}-${p.month}-${p.day}`;
}
