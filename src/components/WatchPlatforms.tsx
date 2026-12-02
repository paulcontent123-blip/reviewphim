import { PLATFORMS } from "@/lib/platforms";
import { SectionHeading } from "./SectionHeading";

/** Thay cho khối "Đối tác & Hợp tác" của demo: chỉ các nền tảng web đang dẫn tới, không nêu số liệu hay quan hệ đối tác (T27). */
export function WatchPlatforms() {
  const items = Object.values(PLATFORMS)
    .filter((p) => p.name !== PLATFORMS.other.name)
    .sort((a, b) => a.order - b.order);
  return (
    <section className="mb-8">
      <SectionHeading title="Nơi xem phim" />
      <div className="card flex flex-wrap items-center gap-x-5 gap-y-3 p-4">
        <ul aria-label="Nền tảng" className="flex flex-wrap gap-2">
          {items.map((p) => (
            <li key={p.name} className="rounded-md px-3 py-1.5 text-xs font-bold text-white" style={{ background: p.color }}>
              {p.name}
            </li>
          ))}
        </ul>
        <p className="min-w-[220px] flex-1 text-sm text-fg2">Liên kết dẫn tới nền tảng có bản quyền. ReviewPhim.vn không phát phim.</p>
      </div>
    </section>
  );
}
