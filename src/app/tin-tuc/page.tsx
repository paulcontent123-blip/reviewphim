import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEMO_NEWS, showDemoSections } from "@/lib/demo-sections";

export const metadata: Metadata = { title: "Tin tức điện ảnh", robots: { index: false, follow: false } };

/** Trang tin mẫu (T28): chỉ có ở máy local và bản xem trước, bản chạy thật trả 404 vì chưa có chức năng tin tức. */
export default function NewsPage() {
  if (!showDemoSections()) notFound();
  return (
    <div className="wrap" data-demo-section>
      <h1 className="mb-1 flex flex-wrap items-center gap-2 font-display text-2xl font-bold">
        Tin tức điện ảnh
        <span className="rounded bg-[rgba(196,125,16,0.12)] px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-goldtext">Nội dung mẫu</span>
      </h1>
      <p className="mb-5 text-sm text-fg3">Chưa có chức năng tin tức. Trang này chỉ để xem giao diện.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {DEMO_NEWS.map((n) => (
          <article key={n.title} className="card overflow-hidden">
            <div className="relative flex h-32 items-center justify-center text-4xl" style={{ background: n.gradient }}>
              <span aria-hidden>{n.icon}</span>
              <span className="absolute left-3 top-3 rounded px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: n.color }}>
                {n.category}
              </span>
            </div>
            <div className="p-3">
              <h2 className="text-sm font-bold leading-snug">{n.title}</h2>
              <p className="mt-1 text-xs text-fg3">
                {n.date} · {n.minutes} phút đọc
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
