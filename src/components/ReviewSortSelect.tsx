"use client";

import { SORTS, type SortSlug } from "@/lib/review-page";

/** Ô chọn sắp xếp theo demo. Đổi lựa chọn là tải lại trang; không có JavaScript thì dùng nút "Áp dụng". */
export function ReviewSortSelect({ value, keep }: { value: SortSlug; keep: Record<string, string> }) {
  return (
    <form method="get" action="/review" className="flex items-center gap-2">
      {Object.entries(keep).map(([name, v]) => (
        <input key={name} type="hidden" name={name} value={v} />
      ))}
      <label htmlFor="sap-xep" className="sr-only">
        Sắp xếp
      </label>
      <select id="sap-xep" name="sap-xep" defaultValue={value} onChange={(e) => e.currentTarget.form?.requestSubmit()} className="field !min-h-[44px] !w-auto !py-1 text-sm">
        {SORTS.map((s) => (
          <option key={s.slug} value={s.slug}>
            {s.name}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="btn-ghost">
          Áp dụng
        </button>
      </noscript>
    </form>
  );
}
