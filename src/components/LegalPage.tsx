import { LEGAL_APPROVED, LEGAL_UPDATED } from "@/lib/legal";

/** Khung chung cho trang điều khoản và chính sách. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="wrap max-w-3xl">
      {!LEGAL_APPROVED && (
        <p role="note" className="card mb-4 border-crimson p-4 text-sm font-semibold text-fg2">
          Bản nháp, chưa rà soát pháp lý. Nội dung có thể thay đổi.
        </p>
      )}
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-fg3">Cập nhật lần cuối: {LEGAL_UPDATED}</p>
      <div className="mt-6 space-y-4 leading-relaxed text-fg2 [&_a]:underline [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-fg [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </article>
  );
}
