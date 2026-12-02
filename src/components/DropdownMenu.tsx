"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Kiểu dòng trong menu; dùng cho Link hoặc button có role="menuitem" hay "menuitemradio". */
export const MENU_ITEM =
  "flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-fg2 hover:bg-bg3 hover:text-fg focus-visible:bg-bg3 focus-visible:outline-none";

interface Props {
  /** Nhãn đọc màn hình của nút mở và của menu. */
  label: string;
  triggerClassName: string;
  triggerTitle?: string;
  disabled?: boolean;
  /** Nội dung nút mở. */
  trigger: ReactNode;
  /** Các dòng; gọi close() để đóng sau khi chọn. */
  children: (close: () => void) => ReactNode;
  /** Lớp của khung ngoài, ví dụ để chiếm chỗ trong hàng. */
  className?: string;
}

/**
 * Menu thả xuống dùng chung (menu tài khoản, menu trạng thái Watchlist): mở bằng bấm, đóng bằng Esc (trả tiêu điểm về nút),
 * bấm ra ngoài, hoặc chọn một dòng; mũi tên lên xuống đổi dòng; tự căn lại khi sát mép màn hình.
 */
export function DropdownMenu({ label, triggerClassName, triggerTitle, disabled, trigger, children, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ left: false, up: false });
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
  const closeMenu = () => setOpen(false);

  // Đo sau khi vẽ: sát mép phải thì căn trái, tràn đáy mà phía trên còn chỗ thì mở lên trên.
  useLayoutEffect(() => {
    if (!open || !menu.current || !button.current) return;
    const m = menu.current.getBoundingClientRect();
    const b = button.current.getBoundingClientRect();
    setPlace({ left: m.left < 8 || b.right - m.width < 8, up: m.bottom > innerHeight - 8 && b.top - m.height > 8 });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const checked = items().find((el) => el.getAttribute("aria-checked") === "true");
    (checked ?? items()[0])?.focus();
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const list = items();
      const at = list.indexOf(document.activeElement as HTMLElement);
      const next = e.key === "ArrowDown" ? (at + 1) % list.length : (at <= 0 ? list.length : at) - 1;
      list[next]?.focus();
    }
  };

  return (
    <div ref={root} className={`relative ${className}`} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title={triggerTitle}
        disabled={disabled}
        // Mỗi lần mở đo lại từ vị trí mặc định (căn phải, xuống dưới).
        onClick={() => {
          setPlace({ left: false, up: false });
          setOpen((v) => !v);
        }}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={menu}
          role="menu"
          aria-label={label}
          className={`card absolute z-40 w-52 p-1.5 shadow-lg ${place.left ? "left-0" : "right-0"} ${place.up ? "bottom-full mb-1" : "top-full mt-1"}`}
        >
          {children(closeMenu)}
        </div>
      )}
    </div>
  );
}
