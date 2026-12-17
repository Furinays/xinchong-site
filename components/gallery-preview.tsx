import type { GalleryItem } from "@/lib/gallery";

/**
 * 形象预览：雪碧图只显示第一格（4 列里最左上的 128px 帧），立绘按 contain 显示。
 * 全部用 background-image 实现，不需要额外裁剪图片。
 */
export function GalleryPreview({
  item,
  className = "",
}: {
  item: GalleryItem;
  className?: string;
}) {
  const style =
    item.type === "sprite"
      ? {
          backgroundImage: `url("${item.imageUrl}")`,
          backgroundSize: "400% auto",
          backgroundPosition: "0 0",
        }
      : {
          backgroundImage: `url("${item.imageUrl}")`,
          backgroundSize: "contain",
          backgroundPosition: "center",
        };
  return (
    <div
      role="img"
      aria-label={`${item.name} 预览`}
      className={`bg-zinc-100 bg-no-repeat dark:bg-zinc-900 ${className}`}
      style={style}
    />
  );
}
