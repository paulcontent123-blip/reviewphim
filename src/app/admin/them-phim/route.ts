import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { parseTmdbRef } from "@/lib/admin-report";
import { requireAdmin } from "@/lib/data/admin";
import { serviceClient } from "@/lib/supabase/service";
import { syncOne } from "@/lib/tmdb-sync";

export const dynamic = "force-dynamic";

/** Thêm một phim theo mã TMDB (T45). Khóa bỏ qua RLS chỉ được dùng sau khi đã kiểm nguồn gửi và quyền admin. */
export async function POST(request: NextRequest) {
  // Chặn form gửi từ trang khác.
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) {
    return new NextResponse("Yêu cầu không hợp lệ.", { status: 403 });
  }
  await requireAdmin("/admin/phim");

  // 303 để trình duyệt mở trang kết quả bằng GET.
  const back = (them: string, slug?: string) =>
    new NextResponse(null, { status: 303, headers: { Location: `/admin/phim?them=${them}${slug ? `&phim=${slug}` : ""}#them-phim` } });

  const form = await request.formData();
  const ref = parseTmdbRef(String(form.get("tmdb") ?? ""), String(form.get("loai") ?? ""));
  if (!ref) return back("sai");
  const db = serviceClient();
  if (!db || !process.env.TMDB_API_KEY) return back("cau-hinh");

  try {
    const result = await syncOne(db, { ...ref, status: null });
    const { data } = await db.from("films").select("slug").eq("tmdb_type", ref.type).eq("tmdb_id", ref.id).maybeSingle();
    revalidatePath("/", "layout");
    return back(result === "inserted" ? "moi" : "cap-nhat", data?.slug);
  } catch (e) {
    console.error("them-phim", e instanceof Error ? e.message : e);
    return back("loi");
  }
}
