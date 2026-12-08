"use client";

import type { MdKind } from "@/lib/news-editor";

const TOOLS: { kind: MdKind; label: string; face: string; className?: string }[] = [
  { kind: "bold", label: "Đậm", face: "B", className: "font-bold" },
  { kind: "italic", label: "Nghiêng", face: "I", className: "italic" },
  { kind: "h2", label: "Tiêu đề cấp 2", face: "H2" },
  { kind: "h3", label: "Tiêu đề cấp 3", face: "H3" },
  { kind: "ul", label: "Danh sách", face: "• —" },
  { kind: "quote", label: "Trích dẫn", face: "❝" },
  { kind: "link", label: "Liên kết", face: "🔗" },
];

/** Thanh công cụ Markdown của trình soạn tin tức (T42). */
export function MarkdownToolbar({ onApply, disabled }: { onApply: (kind: MdKind) => void; disabled?: boolean }) {
  return (
    <div role="toolbar" aria-label="Định dạng nội dung" className="flex flex-wrap gap-1 border-b border-line bg-bg3 p-1.5">
      {TOOLS.map((t) => (
        <button
          key={t.kind}
          type="button"
          title={t.label}
          aria-label={t.label}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onApply(t.kind)}
          className={`min-h-[44px] min-w-[44px] rounded-md border border-line bg-bg2 px-2 text-sm text-fg2 hover:border-gold hover:text-fg disabled:opacity-40 ${t.className ?? ""}`}
        >
          {t.face}
        </button>
      ))}
    </div>
  );
}
