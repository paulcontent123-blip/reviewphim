import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/AdminNav";
import { guardAdminLayout } from "@/lib/data/admin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quản trị", robots: { index: false, follow: false } };

/** Trang quản trị có thanh riêng (T41); thanh và chân trang của site được ẩn ở đường dẫn /admin. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await guardAdminLayout();
  return (
    <>
      <AdminNav />
      <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-5">{children}</div>
    </>
  );
}
