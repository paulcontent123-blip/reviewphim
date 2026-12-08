import { NewsEditor } from "@/components/admin/NewsEditor";
import { requireAdmin } from "@/lib/data/admin";

export default async function NewNewsPage() {
  await requireAdmin("/admin/tin-tuc/moi");
  return (
    <>
      <h1 className="mb-4 font-display text-2xl font-bold">Thêm bài viết mới</h1>
      <NewsEditor nowIso={new Date().toISOString()} />
    </>
  );
}
