import { UserNav } from "@/components/UserNav";

/** Trang cá nhân có thanh riêng (T52); thanh và chân trang của site được ẩn ở đường dẫn /ca-nhan. */
export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <UserNav />
      {children}
    </>
  );
}
