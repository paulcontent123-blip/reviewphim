import { supabaseUrl } from "@/lib/env";

/** Ảnh trong bài Cộng đồng (T54 đợt 2). Luật thật nằm ở migration 0017; các hằng số này phải khớp với nó. */
export const POST_IMAGE_BUCKET = "post-images";
export const POST_IMAGE_MAX = 3;
/** Ảnh gốc chọn từ máy; sau khi thu nhỏ phải dưới POST_IMAGE_OUT_MAX (bằng giới hạn của bucket). */
export const POST_IMAGE_SOURCE_MAX = 10 * 1024 * 1024;
export const POST_IMAGE_OUT_MAX = 2 * 1024 * 1024;
export const POST_IMAGE_EDGE = 1600;
export const POST_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const POST_IMAGE_ERRORS = {
  type: "Chỉ nhận ảnh JPEG, PNG hoặc WebP.",
  source: "Ảnh quá lớn, tối đa 10 MB.",
  out: "Ảnh vẫn quá nặng sau khi thu nhỏ (tối đa 2 MB). Hãy chọn ảnh khác.",
  count: `Mỗi bài tối đa ${POST_IMAGE_MAX} ảnh.`,
  read: "Không đọc được ảnh này.",
  upload: "Không tải ảnh lên được, vui lòng thử lại.",
} as const;

/** Kiểm tra file người dùng chọn trước khi thu nhỏ; trả thông báo lỗi hoặc null. */
export function checkSourceImage(file: { type: string; size: number }): string | null {
  if (!(POST_IMAGE_TYPES as readonly string[]).includes(file.type)) return POST_IMAGE_ERRORS.type;
  if (file.size > POST_IMAGE_SOURCE_MAX) return POST_IMAGE_ERRORS.source;
  return null;
}

/** Kích thước sau khi thu nhỏ: cạnh dài tối đa `edge`, giữ tỉ lệ, không phóng to. */
export function fitSize(width: number, height: number, edge = POST_IMAGE_EDGE): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= edge) return { width, height };
  const k = edge / longest;
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** Đường dẫn file trong bucket: <id người dùng>/<uuid>.webp. */
export const imagePath = (userId: string, fileId: string) => `${userId}/${fileId}.webp`;

/** Đường dẫn đúng dạng và thuộc thư mục của `userId`. Database kiểm tra lại: đây chỉ để báo lỗi sớm. */
export const isOwnImagePath = (path: string, userId: string) => new RegExp(`^${userId}/${UUID}\\.webp$`).test(path);

/** Địa chỉ công khai của ảnh. */
export const imageUrl = (path: string, base = supabaseUrl) => `${base}/storage/v1/object/public/${POST_IMAGE_BUCKET}/${path}`;

/** Chuẩn hóa danh sách đường dẫn từ form: bỏ ô trống, bỏ trùng. */
export const cleanImagePaths = (values: unknown[]): string[] => [...new Set(values.map((v) => String(v ?? "").trim()).filter(Boolean))];
