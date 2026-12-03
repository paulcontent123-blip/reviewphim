import Link from "next/link";

/** Thẻ số của Dashboard (kpi-card của demo). tone "warn": số cần xử lý (hiện màu đỏ khi lớn hơn 0). */
export function KpiCard({ label, value, note, href, warn }: { label: string; value: string; note: string; href: string; warn?: boolean }) {
  return (
    <Link href={href} prefetch={false} data-kpi={label} className="card block p-4 transition hover:-translate-y-0.5 hover:border-gold">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-fg3">{label}</p>
      <p className="my-1 font-display text-3xl font-bold">{value}</p>
      <p className={`text-xs font-semibold ${warn ? "text-crimson" : "text-[#2A8A45]"}`}>{note}</p>
    </Link>
  );
}
