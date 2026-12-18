import "server-only";
import { POST_IMAGE_BUCKET } from "@/lib/post-images";
import { serviceClient } from "@/lib/supabase/service";

/** Xóa file ảnh trong Storage (bỏ qua RLS). Lỗi chỉ ghi log: file sót sẽ được cron dọn. */
export async function removeImageFiles(paths: string[]): Promise<void> {
  if (!paths.length) return;
  const db = serviceClient();
  if (!db) return;
  const { error } = await db.storage.from(POST_IMAGE_BUCKET).remove(paths);
  if (error) console.error("removeImageFiles", error.message);
}

/** Bài bị ẩn: xóa file ảnh và để trống cột images, để bài hiện lại (nếu admin bỏ ẩn) không còn ảnh hỏng. */
export async function clearPostImages(postId: string): Promise<void> {
  const db = serviceClient();
  if (!db) return;
  const { data, error } = await db.from("posts").select("images").eq("id", postId).maybeSingle();
  if (error) {
    console.error("clearPostImages", error.message);
    return;
  }
  const paths = (data?.images as string[] | undefined) ?? [];
  if (!paths.length) return;
  await removeImageFiles(paths);
  const { error: updateError } = await db.from("posts").update({ images: [] }).eq("id", postId);
  if (updateError) console.error("clearPostImages update", updateError.message);
}
