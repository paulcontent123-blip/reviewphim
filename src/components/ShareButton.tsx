"use client";

import { useState } from "react";
import { useHydrated } from "@/lib/use-hydrated";

/** Sao chép địa chỉ trang; trên điện thoại có hỗ trợ thì mở hộp chia sẻ. Chưa có JavaScript thì ẩn. */
export function ShareButton({ title, path, className = "btn border border-white/40 text-white", statusClass = "text-white/80", label = "Chia sẻ" }: { title: string; path?: string; className?: string; statusClass?: string; label?: string }) {
  const hydrated = useHydrated();
  const [note, setNote] = useState("");

  async function share() {
    const url = path ? new URL(path, location.origin).href : location.href;
    try {
      if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote("Đã sao chép link");
    } catch {
      setNote("Không sao chép được, hãy copy địa chỉ trên thanh trình duyệt");
    }
    setTimeout(() => setNote(""), 2000);
  }

  return (
    <>
      <button type="button" onClick={share} hidden={!hydrated} className={className}>
        {label}
      </button>
      <span role="status" className={`self-center text-xs ${statusClass}`}>
        {note}
      </span>
    </>
  );
}
