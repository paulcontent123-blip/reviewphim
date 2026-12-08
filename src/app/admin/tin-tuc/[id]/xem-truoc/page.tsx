import { notFound } from "next/navigation";
import { ArticleView } from "@/components/ArticleView";
import { requireAdmin } from "@/lib/data/admin";
import { adminNewsById } from "@/lib/data/news";
import { newsState } from "@/lib/news";
import { isUuid } from "@/lib/text";

type Props = { params: Promise<{ id: string }> };

/** Xem trước bài (kể cả nháp và bài hẹn giờ) đúng như trang bài công khai. Chỉ admin xem được. */
export default async function PreviewNewsPage({ params }: Props) {
  const { id } = await params;
  await requireAdmin(`/admin/tin-tuc/${isUuid(id) ? id : ""}/xem-truoc`);
  if (!isUuid(id)) notFound();
  const news = await adminNewsById(id);
  if (!news) notFound();
  const state = newsState(news);
  const label = { draft: "Bản nháp", scheduled: "Đã lên lịch", published: "Đã đăng", trashed: "Trong thùng rác" }[state];
  return (
    <>
      <p role="status" className="mx-auto mb-4 max-w-3xl rounded-lg border border-gold/40 bg-bg3 px-3 py-2 text-sm">
        Xem trước ({label}): trang này chỉ admin thấy. Khách chỉ thấy bài sau khi đăng.
      </p>
      <ArticleView
        title={news.title}
        category={news.category}
        publishedAt={news.published_at}
        authorName={news.author_name}
        excerpt={news.excerpt}
        body={news.body}
        coverUrl={news.cover_url}
        tags={news.tags}
        sourceName={news.source_name}
        sourceUrl={news.source_url}
        preview
      />
    </>
  );
}
