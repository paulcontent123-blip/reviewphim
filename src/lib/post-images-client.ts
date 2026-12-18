"use client";

import { fitSize, POST_IMAGE_ERRORS, POST_IMAGE_OUT_MAX } from "@/lib/post-images";

/**
 * Thu nhỏ ảnh và mã hóa lại thành WebP bằng canvas (T54 đợt 2). Vẽ lại ảnh nên dữ liệu ẩn (vị trí GPS, thông tin máy chụp) không còn.
 * Ném Error với thông báo tiếng Việt khi không đọc được ảnh hoặc ảnh vẫn quá nặng.
 */
export async function toWebp(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(POST_IMAGE_ERRORS.read);
  }
  const { width, height } = fitSize(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(POST_IMAGE_ERRORS.read);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  // Giảm dần chất lượng cho tới khi dưới 2 MB.
  for (const quality of [0.85, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (!blob || blob.type !== "image/webp") throw new Error(POST_IMAGE_ERRORS.read);
    if (blob.size <= POST_IMAGE_OUT_MAX) return blob;
  }
  throw new Error(POST_IMAGE_ERRORS.out);
}
