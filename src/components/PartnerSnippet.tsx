import Link from "next/link";
import { PARTNER_TYPES } from "@/lib/partner";
import { SectionHeading } from "./SectionHeading";

/** Khối "Đối tác & Hợp tác" theo demo v4 (partner-snippet): khung vàng nhạt bấm được, dẫn tới trang /hop-tac. Không nêu số liệu hay logo bên thứ ba. */
export function PartnerSnippet() {
  return (
    <section aria-label="Đối tác và Hợp tác" className="mb-8">
      <SectionHeading title="🤝 Đối tác & Hợp tác" />
      <Link
        href="/hop-tac"
        prefetch={false}
        className="flex min-h-[44px] flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-[rgba(196,125,16,0.18)] bg-[linear-gradient(135deg,rgba(196,125,16,0.08),rgba(21,101,192,0.06))] p-4 transition-colors hover:border-gold"
      >
        <span className="min-w-[220px] flex-1">
          <span className="block text-sm font-bold">ReviewPhim.vn · Mở rộng hợp tác 2026–2027</span>
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {PARTNER_TYPES.map((t) => (
              <span key={t} className="rounded-md border border-line bg-bg3 px-2 py-0.5 text-[11.5px] font-semibold text-fg2">
                {t}
              </span>
            ))}
          </span>
        </span>
        <span className="btn-gold shrink-0">Tìm hiểu →</span>
      </Link>
    </section>
  );
}
