import Link from "next/link";

/** Tiêu đề khối kiểu demo: tên, nhãn nhỏ cạnh tên, liên kết "Xem tất cả" bên phải khi có trang đích. */
export function SectionHeading({ title, label, href }: { title: string; label?: string; href?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="sec-title flex flex-wrap items-center gap-2">
        {title}
        {label && (
          <span className="rounded bg-[rgba(196,125,16,0.12)] px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-goldtext">{label}</span>
        )}
      </h2>
      {href && (
        <Link href={href} className="more">
          Xem tất cả →
        </Link>
      )}
    </div>
  );
}
