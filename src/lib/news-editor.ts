export type MdKind = "bold" | "italic" | "h2" | "h3" | "ul" | "quote" | "link";

export interface MdResult {
  value: string;
  start: number;
  end: number;
}

const LINE_PREFIX: Partial<Record<MdKind, string>> = { h2: "## ", h3: "### ", ul: "- ", quote: "> " };

/**
 * Chèn cú pháp Markdown vào khung soạn (thanh công cụ của trình soạn tin tức, T42).
 * Đậm, nghiêng, liên kết bọc phần đang chọn (chưa chọn thì chèn chữ mẫu và chọn sẵn chữ đó);
 * tiêu đề, danh sách, trích dẫn thêm tiền tố cho từng dòng đang chọn (có rồi thì gỡ đi).
 */
export function applyMarkdown(value: string, start: number, end: number, kind: MdKind): MdResult {
  const a = Math.max(0, Math.min(start, end, value.length));
  const b = Math.max(a, Math.min(Math.max(start, end), value.length));
  const prefix = LINE_PREFIX[kind];
  if (prefix) {
    const lineStart = value.lastIndexOf("\n", a - 1) + 1;
    const nextBreak = value.indexOf("\n", b);
    const lineEnd = nextBreak === -1 ? value.length : nextBreak;
    const block = value.slice(lineStart, lineEnd);
    const lines = block.split("\n");
    const allHave = lines.every((l) => l.startsWith(prefix));
    const next = lines.map((l) => (allHave ? l.slice(prefix.length) : `${prefix}${l}`)).join("\n");
    return { value: value.slice(0, lineStart) + next + value.slice(lineEnd), start: lineStart, end: lineStart + next.length };
  }
  const selected = value.slice(a, b);
  if (kind === "link") {
    const text = selected || "văn bản liên kết";
    const insert = `[${text}](https://)`;
    const urlStart = a + text.length + 3;
    return { value: value.slice(0, a) + insert + value.slice(b), start: urlStart, end: urlStart + "https://".length };
  }
  const mark = kind === "bold" ? "**" : "*";
  // Dấu cách ở hai đầu vùng chọn phải nằm ngoài dấu định dạng: "**chữ **" không được Markdown hiểu là in đậm.
  const core = selected.trim();
  const from = core ? a + selected.indexOf(core) : a;
  const to = core ? from + core.length : b;
  const text = core || (kind === "bold" ? "chữ đậm" : "chữ nghiêng");
  return { value: value.slice(0, from) + mark + text + mark + value.slice(to), start: from + mark.length, end: from + mark.length + text.length };
}

/** Số từ trong nội dung (để hiện bộ đếm ở trình soạn). */
export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
