"use client";

import { useState } from "react";
import { imagesEnabled } from "@/lib/features";
import { imageUrl } from "@/lib/post-images";

/** Ảnh trong bài (T54 đợt 2): lưới 1 đến 3 ảnh, bấm mở ảnh lớn ở thẻ mới. Ảnh đã bị xóa (bài bị ẩn) thì tự bỏ khỏi lưới. */
export function PostImages({ paths, author }: { paths?: string[]; author: string }) {
  const [broken, setBroken] = useState<string[]>([]);
  if (!imagesEnabled()) return null;
  const shown = (paths ?? []).filter((p) => !broken.includes(p));
  if (!shown.length) return null;
  return (
    <ul className={`mt-2 grid gap-1.5 ${shown.length === 1 ? "grid-cols-1" : shown.length === 2 ? "grid-cols-2" : "grid-cols-3"}`} aria-label="Ảnh trong bài">
      {shown.map((p) => (
        <li key={p} className="overflow-hidden rounded-lg border border-line bg-bg3">
          <a href={imageUrl(p)} target="_blank" rel="noopener noreferrer" className="block">
            {/* Thẻ img thường: ảnh nằm ở Storage của Supabase, web chưa bật tối ưu ảnh. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl(p)}
              alt={`Ảnh trong bình luận của ${author}`}
              loading="lazy"
              decoding="async"
              onError={() => setBroken((b) => [...b, p])}
              className={`w-full object-cover ${shown.length === 1 ? "max-h-[360px]" : "aspect-square"}`}
            />
          </a>
        </li>
      ))}
    </ul>
  );
}
