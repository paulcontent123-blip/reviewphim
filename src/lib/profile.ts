const BADGES: Record<string, { icon: string; label: string }> = {
  viewer: { icon: "👤", label: "Thành viên" },
  reviewer: { icon: "✍️", label: "Reviewer" },
  partner: { icon: "🤝", label: "Đối tác" },
  admin: { icon: "🛡️", label: "Quản trị" },
};

/** Huy hiệu vai trò ở thẻ hồ sơ; vai lạ hay thiếu thì coi là Thành viên. */
export function roleBadge(role: string | null | undefined): { icon: string; label: string } {
  return (role && BADGES[role]) || BADGES.viewer;
}

/** Nhãn trạng thái bài của chính mình; bài đang hiển thị thì không có nhãn. */
export function reviewStatusLabel(status: string): string | null {
  return status === "hidden" ? "Đang bị ẩn" : null;
}

/** Tách dòng có bài viết khỏi dòng chỉ có điểm chấm (đếm riêng). */
export function splitMyReviews<T extends { has_content: boolean }>(rows: T[]): { written: T[]; rated: number } {
  return { written: rows.filter((r) => r.has_content), rated: rows.filter((r) => !r.has_content).length };
}
