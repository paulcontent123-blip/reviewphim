import Link from "next/link";
import { notFound } from "next/navigation";
import { bulkNews } from "@/app/admin/news-actions";
import { NewsEditor } from "@/components/admin/NewsEditor";
import { requireAdmin } from "@/lib/data/admin";
import { adminNewsById, adminNewsRevisions } from "@/lib/data/news";
import { newsState } from "@/lib/news";
import { isUuid } from "@/lib/text";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ luu?: string }> };

/** Soạn và sửa bài (T42). Bài trong Thùng rác không sửa được: chỉ khôi phục hoặc xóa vĩnh viễn. */
export default async function EditNewsPage({ params, searchParams }: Props) {
  const { id } = await params;
  await requireAdmin(`/admin/tin-tuc/${isUuid(id) ? id : ""}`);
  if (!isUuid(id)) notFound();
  const news = await adminNewsById(id);
  if (!news) notFound();
  const nowIso = new Date().toISOString();

  if (news.status === "trashed") {
    return (
      <>
        <h1 className="mb-4 font-display text-2xl font-bold">{news.title}</h1>
        <div className="card max-w-xl p-5">
          <p className="mb-3 text-sm">Bài này đang ở Thùng rác nên không sửa được. Hãy khôi phục để sửa tiếp.</p>
          <form action={bulkNews} className="flex flex-wrap gap-2">
            <input type="hidden" name="back" value="/admin/tin-tuc?trang-thai=trashed" />
            <button type="submit" name="row_action" value={`restore:${news.id}`} className="btn-gold">
              Khôi phục
            </button>
          </form>
          <p className="mt-3 text-sm">
            <Link href="/admin/tin-tuc?trang-thai=trashed" prefetch={false} className="font-medium text-goldtext underline">
              ← Về Thùng rác
            </Link>
          </p>
        </div>
      </>
    );
  }

  const revisions = await adminNewsRevisions(id);
  const saved = (await searchParams).luu;
  const state = newsState(news, Date.parse(nowIso));
  const notice =
    saved === "draft" ? "Đã lưu nháp." : saved === "published" ? (state === "scheduled" ? "Đã lên lịch đăng bài." : "Đã đăng bài và cập nhật trang tin tức.") : undefined;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Sửa bài viết</h1>
        <Link href="/admin/tin-tuc/moi" prefetch={false} className="btn-ghost">
          Thêm bài viết mới
        </Link>
        <Link href="/admin/tin-tuc" prefetch={false} className="inline-flex min-h-[44px] items-center text-sm font-medium text-goldtext underline">
          ← Danh sách bài viết
        </Link>
      </div>
      <NewsEditor key={`${news.id}-${news.updated_at}`} news={news} revisions={revisions} notice={notice} nowIso={nowIso} />
    </>
  );
}
