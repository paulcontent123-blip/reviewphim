import { NewsCards } from "./DemoNews";
import { NewsCard } from "./NewsCard";
import { SectionHeading } from "./SectionHeading";
import type { NewsItem } from "@/lib/news";

/** Khối Tin tức ở trang chủ: bài thật khi có; chưa có thì bản xem trước dùng khối mẫu (T28), bản thật ẩn khối. */
export function HomeNews({ items, demo }: { items: NewsItem[]; demo: boolean }) {
  if (items.length === 0) return demo ? <NewsCards /> : null;
  return (
    <section className="mb-8">
      <SectionHeading title="Tin tức điện ảnh" href="/tin-tuc" />
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((n) => (
          <NewsCard key={n.id} item={n} />
        ))}
      </div>
    </section>
  );
}
