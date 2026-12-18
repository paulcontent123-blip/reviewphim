import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { removeImageFiles } from "@/lib/post-images-server";
import { serviceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

/** Xóa ảnh tải lên quá 24 giờ mà không bài nào dùng (T54 đợt 2). Mỗi lần tối đa 500 file; lần sau xóa tiếp. */
export async function GET(request: NextRequest) {
  if (!cronAuthorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Thiếu SUPABASE_SERVICE_ROLE_KEY" }, { status: 503 });
  const { data, error } = await db.rpc("orphan_post_images");
  if (error) {
    // Chưa chạy migration 0017: không có gì để dọn.
    if (error.code === "PGRST202" || error.code === "42883") return NextResponse.json({ removed: 0 });
    console.error("post-images-cleanup", error.message);
    return NextResponse.json({ error: error.message }, { status: 502 });
  }
  const paths = ((data ?? []) as { name: string }[]).map((r) => r.name);
  await removeImageFiles(paths);
  return NextResponse.json({ removed: paths.length });
}
