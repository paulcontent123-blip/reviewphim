import Link from "next/link";

/** Thẻ số của Dashboard (kpi-card của demo). Không có `value` là chưa có dữ liệu: hiện "—" và không bấm được. */
export function KpiCard({ label, value, note, href, warn }: { label: string; value?: string; note: string; href?: string; warn?: boolean }) {
  const body = (
    <>
      <p className="text-[11px] font-bold uppercase tracking-wide text-fg3">{label}</p>
      <p className={`my-1 text-[26px] font-extrabold tabular-nums ${value === undefined ? "text-fg3" : ""}`}>{value ?? "—"}</p>
      <p className={`text-[11px] font-semibold ${value === undefined ? "text-fg3" : warn ? "text-crimson" : "text-[#2A8A45]"}`}>{note}</p>
    </>
  );
  return href ? (
    <Link href={href} prefetch={false} data-kpi={label} className="card block p-4 transition hover:-translate-y-0.5 hover:border-gold">
      {body}
    </Link>
  ) : (
    <div data-kpi={label} className="card p-4">
      {body}
    </div>
  );
}
