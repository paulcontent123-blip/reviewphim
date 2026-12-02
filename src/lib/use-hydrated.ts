import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/**
 * false trong HTML từ máy chủ và lúc hydrate; true khi JavaScript đã chạy trong trình duyệt.
 * Form có mật khẩu phải khóa nút gửi tới lúc đó: chưa có JavaScript thì trình duyệt tự gửi form và lộ mật khẩu trên địa chỉ.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}
