import { inflateSync } from "node:zlib";

/**
 * 形象广场的 PNG 校验（P2-17）。
 *
 * 服务端不能相信浏览器传来的文件，所以要自己把 PNG 解码一遍：
 * - 校验与客户端导入（src/main/importer.ts）一致的规则：
 *   雪碧图 4 列、行数 4/5/9、每格 64–256、必须有透明区域；
 *   立绘 接近正方形（0.7–1.4）、边长 128–1024、必须有透明区域。
 * - 只支持 8 位、非隔行的 PNG（常见绘图软件默认导出格式）。
 * - 顺手把非必要 chunk（tEXt/eXIf/... 元数据）剥掉，得到干净的 PNG。
 */

export const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export type GalleryKind = "sprite" | "l2";

export interface PngInfo {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  interlace: number;
}

const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
export const SPRITE_COLUMNS = 4;
export const SPRITE_MIN_CELL = 64;
export const SPRITE_MAX_CELL = 256;
export const SPRITE_ROWS = [4, 5, 9] as const;

/** 只读头部信息（列表页算规格用，不解码像素） */
export function readPngInfo(buffer: Buffer): PngInfo | null {
  if (buffer.length < 33 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  if (buffer.toString("ascii", 12, 16) !== "IHDR") return null;
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bitDepth: buffer[24],
    colorType: buffer[25],
    interlace: buffer[28],
  };
}

interface ParsedPng {
  info: PngInfo;
  palette: Buffer | null;
  transparency: Buffer | null;
  idat: Buffer[];
  /** 只保留 IHDR / PLTE / tRNS / IDAT / IEND 的干净 PNG */
  clean: Buffer;
}

function parsePng(buffer: Buffer): ParsedPng | null {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return null;

  const keep: Buffer[] = [PNG_SIGNATURE];
  const idat: Buffer[] = [];
  let info: PngInfo | null = null;
  let palette: Buffer | null = null;
  let transparency: Buffer | null = null;

  let offset = 8;
  let sawEnd = false;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (end > buffer.length) return null;
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    const raw = buffer.subarray(offset, end);

    if (type === "IHDR") {
      if (length !== 13) return null;
      info = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        interlace: data[12],
      };
      keep.push(raw);
    } else if (type === "PLTE") {
      palette = Buffer.from(data);
      keep.push(raw);
    } else if (type === "tRNS") {
      transparency = Buffer.from(data);
      keep.push(raw);
    } else if (type === "IDAT") {
      idat.push(Buffer.from(data));
      keep.push(raw);
    } else if (type === "IEND") {
      keep.push(raw);
      sawEnd = true;
      break;
    }
    // 其余 chunk（tEXt / iTXt / zTXt / eXIf / tIME / gAMA ...）丢弃
    offset = end;
  }

  if (!info || idat.length === 0 || !sawEnd) return null;
  if (!CHANNELS[info.colorType]) return null;
  if (info.colorType === 3 && !palette) return null;

  return { info, palette, transparency, idat, clean: Buffer.concat(keep) };
}

interface DecodedImage {
  width: number;
  height: number;
  alphaAt: (x: number, y: number) => number;
}

function decodePng(png: ParsedPng): DecodedImage | null {
  const { info, transparency } = png;
  if (info.bitDepth !== 8) return null;
  const channels = CHANNELS[info.colorType];
  if (!channels) return null;

  const { width, height } = info;
  if (width <= 0 || height <= 0) return null;
  // 防止解压炸弹：尺寸上限已由调用方按规则限制，这里再兜一层
  if (width > 4096 || height > 4096 || width * height > 4_500_000) return null;

  const bytesPerRow = width * channels;
  const expected = height * (bytesPerRow + 1);
  let raw: Buffer;
  try {
    raw = inflateSync(Buffer.concat(png.idat), { maxOutputLength: expected + 64 });
  } catch {
    return null;
  }
  if (raw.length !== expected) return null;

  // 反滤波（PNG 滤镜 0–4）
  const pixels = Buffer.alloc(height * bytesPerRow);
  let prev = Buffer.alloc(bytesPerRow);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (bytesPerRow + 1);
    const filter = raw[rowStart];
    const line = raw.subarray(rowStart + 1, rowStart + 1 + bytesPerRow);
    const cur = pixels.subarray(y * bytesPerRow, (y + 1) * bytesPerRow);
    for (let i = 0; i < bytesPerRow; i += 1) {
      const a = i >= channels ? cur[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      let v = line[i];
      if (filter === 1) v = (v + a) & 0xff;
      else if (filter === 2) v = (v + b) & 0xff;
      else if (filter === 3) v = (v + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        v = (v + pr) & 0xff;
      } else if (filter !== 0) {
        return null;
      }
      cur[i] = v;
    }
    prev = cur;
  }

  // tRNS：调色板索引的 alpha 表 / 透明色键
  let paletteAlpha: Buffer | null = null;
  let trnsGray: number | null = null;
  let trnsRgb: [number, number, number] | null = null;
  if (transparency) {
    if (info.colorType === 3) paletteAlpha = transparency;
    else if (info.colorType === 0 && transparency.length >= 2) trnsGray = transparency.readUInt16BE(0);
    else if (info.colorType === 2 && transparency.length >= 6) {
      trnsRgb = [
        transparency.readUInt16BE(0),
        transparency.readUInt16BE(2),
        transparency.readUInt16BE(4),
      ];
    }
  }

  return {
    width,
    height,
    alphaAt:
      info.colorType === 6
        ? (x, y) => pixels[y * bytesPerRow + x * channels + 3]
        : info.colorType === 4
          ? (x, y) => pixels[y * bytesPerRow + x * channels + 1]
          : info.colorType === 3
            ? (x, y) => {
                const index = pixels[y * bytesPerRow + x * channels];
                return paletteAlpha && index < paletteAlpha.length ? paletteAlpha[index] : 255;
              }
            : info.colorType === 2
              ? (x, y) => {
                  const i = y * bytesPerRow + x * channels;
                  if (
                    trnsRgb &&
                    pixels[i] === trnsRgb[0] &&
                    pixels[i + 1] === trnsRgb[1] &&
                    pixels[i + 2] === trnsRgb[2]
                  ) {
                    return 0;
                  }
                  return 255;
                }
              : (x, y) => {
                  if (trnsGray !== null && pixels[y * bytesPerRow + x * channels] === trnsGray) return 0;
                  return 255;
                },
  };
}

interface RequiredFrame {
  index: number;
  label: string;
}

/** 与客户端 importer 的 requiredStartFrames 对应：必需动作的首帧不能是空的 */
function requiredStartFrames(rows: number): RequiredFrame[] {
  const clickRow = rows === 4 ? 2 : 3;
  const dragRow = rows === 4 ? 3 : 4;
  const sleepRow = rows === 4 ? 4 : 5;
  const core: RequiredFrame[] = [
    { index: 0, label: "待机（第 1 行第 1 格）" },
    { index: (clickRow - 1) * SPRITE_COLUMNS, label: `点击（第 ${clickRow} 行第 1 格）` },
    { index: (dragRow - 1) * SPRITE_COLUMNS, label: `拖拽（第 ${dragRow} 行第 1 格）` },
    { index: (sleepRow - 1) * SPRITE_COLUMNS, label: `睡觉（第 ${sleepRow} 行第 1 格）` },
  ];
  if (rows !== 9) return core;
  return [
    ...core,
    { index: 20, label: "招手（第 6 行第 1 格）" },
    { index: 24, label: "伸懒腰（第 7 行第 1 格）" },
    { index: 28, label: "摸头（第 8 行第 1 格）" },
    { index: 32, label: "生气（第 9 行第 1 格）" },
  ];
}

export type ValidateResult =
  | {
      ok: true;
      clean: Buffer;
      width: number;
      height: number;
      rows?: number;
      cell?: number;
    }
  | { ok: false; error: string };

export function validateGalleryPng(buffer: Buffer, kind: GalleryKind): ValidateResult {
  const png = parsePng(buffer);
  if (!png) {
    return {
      ok: false,
      error:
        kind === "sprite"
          ? "这个文件读不出来。请确认它是 PNG 图片，而不是改了后缀名的其它格式。"
          : "这个文件读不出来。请确认它是 PNG 图片。",
    };
  }
  const { width, height } = png.info;

  if (png.info.interlace !== 0) {
    return {
      ok: false,
      error: "这张 PNG 是隔行扫描格式，暂时不支持。请用「非隔行 / Non-interlaced」重新导出后再上传。",
    };
  }
  if (png.info.bitDepth !== 8) {
    return { ok: false, error: "请导出为 8 位 PNG（常见绘图软件的默认设置）后再上传。" };
  }

  if (kind === "sprite") {
    if (width % SPRITE_COLUMNS !== 0) {
      return {
        ok: false,
        error: `图片宽度 ${width} 不能被 ${SPRITE_COLUMNS} 整除。整图应该正好是 ${SPRITE_COLUMNS} 列等宽的格子。`,
      };
    }
    const cell = width / SPRITE_COLUMNS;
    if (height % cell !== 0) {
      return {
        ok: false,
        error: `图片高度 ${height} 不是每格高度 ${cell} 的整数倍。每格应该是正方形，整图高度 = 格高 × 行数。`,
      };
    }
    const rows = height / cell;
    if (!SPRITE_ROWS.includes(rows as (typeof SPRITE_ROWS)[number])) {
      return {
        ok: false,
        error: `图片有 ${rows} 行，但只支持 4 / 5 / 9 行。4 行 = 每行一个动作；5 行 = 待机占前两行（8 帧）；9 行 = 在 5 行基础上再追加招手/伸懒腰/摸头/生气。`,
      };
    }
    if (cell < SPRITE_MIN_CELL || cell > SPRITE_MAX_CELL) {
      return {
        ok: false,
        error: `每格是 ${cell}×${cell}，超出允许范围（${SPRITE_MIN_CELL}–${SPRITE_MAX_CELL}）。建议用 128×128。`,
      };
    }

    const decoded = decodePng(png);
    if (!decoded) return { ok: false, error: "这个 PNG 的数据读不出来（文件可能已损坏），请重新导出后再试。" };

    // 与客户端一致：每 4 像素采样一次，逐个格子统计不透明占比
    const counts: number[] = [];
    const step = 4;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < SPRITE_COLUMNS; col += 1) {
        let opaque = 0;
        let total = 0;
        const x0 = col * cell;
        const y0 = row * cell;
        for (let y = y0; y < y0 + cell; y += step) {
          for (let x = x0; x < x0 + cell; x += step) {
            total += 1;
            if (decoded.alphaAt(x, y) > 10) opaque += 1;
          }
        }
        counts.push(total > 0 ? opaque / total : 0);
      }
    }
    const transparentRatio = 1 - counts.reduce((sum, c) => sum + c, 0) / counts.length;
    if (transparentRatio < 0.2) {
      return {
        ok: false,
        error: "图片几乎没有透明区域，看起来是不透明背景（比如白底）。导出时请勾选「透明背景 / Alpha 通道」。",
      };
    }
    for (const frame of requiredStartFrames(rows)) {
      if ((counts[frame.index] ?? 0) < 0.03) {
        return {
          ok: false,
          error: `第 ${frame.index + 1} 格（${frame.label}）是空的，但它是必需动作的起始帧。`,
        };
      }
    }
    return { ok: true, clean: png.clean, width, height, rows, cell };
  }

  // L2：单张立绘
  const ratio = width / height;
  if (ratio < 0.7 || ratio > 1.4) {
    return {
      ok: false,
      error: `立绘应该接近正方形，你这张是 ${width}×${height}。横躺或竖长的人物放进去会被拉伸。`,
    };
  }
  const side = Math.min(width, height);
  if (side < 128) {
    return { ok: false, error: `图片太小了（${width}×${height}），边长至少 128。` };
  }
  if (side > 1024) {
    return { ok: false, error: `图片太大了（${width}×${height}），边长最多 1024。` };
  }
  const decoded = decodePng(png);
  if (!decoded) return { ok: false, error: "这个 PNG 的数据读不出来（文件可能已损坏），请重新导出后再试。" };

  // 与客户端一致：每 8 像素采样一次，alpha < 200 视为透明
  let transparent = 0;
  let total = 0;
  for (let y = 0; y < height; y += 8) {
    for (let x = 0; x < width; x += 8) {
      total += 1;
      if (decoded.alphaAt(x, y) < 200) transparent += 1;
    }
  }
  if (transparent / total < 0.15) {
    return {
      ok: false,
      error: "图片几乎没有透明区域，看起来是白底或实心背景。请导出带 Alpha 通道的 PNG。",
    };
  }
  return { ok: true, clean: png.clean, width, height };
}
