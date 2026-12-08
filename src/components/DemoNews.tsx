import { DEMO_NEWS } from "@/lib/demo-sections";
import { SectionHeading } from "./SectionHeading";

const SAMPLE = "Nội dung mẫu";

/** Khối Tin tức điện ảnh theo demo. Chỉ hiện khi showDemoSections(); chưa có chức năng tin tức. */
export function NewsCards() {
  return (
    <section className="mb-8" data-demo-section>
      <SectionHeading title="Tin tức điện ảnh" label={SAMPLE} href="/tin-tuc" />
      <div className="grid gap-4 sm:grid-cols-2">
        {DEMO_NEWS.slice(0, 2).map((n) => (
          <article key={n.title} className="card overflow-hidden">
            <div className="relative flex h-28 items-center justify-center text-4xl" style={{ background: n.gradient }}>
              <span aria-hidden>{n.icon}</span>
              <span className="absolute left-3 top-3 rounded px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: n.color }}>
                {n.category}
              </span>
            </div>
            <div className="p-3">
              <h3 className="text-sm font-bold leading-snug">{n.title}</h3>
              <p className="mt-1 text-xs text-fg3">
                {n.date} · {n.minutes} phút đọc
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/** Hộp phụ "Tin tức nổi bật" theo demo. */
export function NewsList() {
  return (
    <aside className="card overflow-hidden" data-demo-section>
      <h2 className="flex items-center justify-between gap-2 border-b-2 border-gold px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-fg2">
        Tin tức nổi bật
        <span className="rounded bg-[rgba(196,125,16,0.12)] px-2 py-0.5 text-[10px] font-bold text-goldtext">{SAMPLE}</span>
      </h2>
      <ul className="px-4">
        {DEMO_NEWS.map((n) => (
          <li key={n.title} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
            <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-xl" style={{ background: n.gradient }}>
              {n.icon}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-snug">{n.title}</span>
              <span className="block text-xs text-fg3">
                {n.date} · {n.category}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** Trang tin mẫu (T28): chỉ khi chưa có bài thật và đang ở máy local hoặc bản xem trước. */
export function DemoNewsPage() {
  return (
    <div className="wrap" data-demo-section>
      <h1 className="mb-1 flex flex-wrap items-center gap-2 font-display text-2xl font-bold">
        Tin tức điện ảnh
        <span className="rounded bg-[rgba(196,125,16,0.12)] px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-goldtext">{SAMPLE}</span>
      </h1>
      <p className="mb-5 text-sm text-fg3">Chưa có bài tin tức nào được đăng. Trang này chỉ để xem giao diện.</p>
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
