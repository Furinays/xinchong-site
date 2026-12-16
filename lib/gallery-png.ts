/**
 * 形象广场的 PNG 工具（P2-16）。
 *
 * 列表 / 详情页只需要读 PNG 头里的宽高来算规格，不解码像素；
 * 上传时的完整校验在 P2-17 里接入（同一套客户端导入规则）。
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

/** 只读头部信息（列表页算规格用） */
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
