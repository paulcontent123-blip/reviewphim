import Link from "next/link";

/**
 * Khung màn đăng nhập theo demo v4: nền tối toàn màn hình, khung 400px bo 20px, logo và dòng mô tả.
 * Tiêu đề h1 chỉ dành cho trình đọc màn hình, vì logo đã là đầu khung.
 */
export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[linear-gradient(135deg,#0a0814,#14080a)] p-5">
      <div className="w-full max-w-[400px] rounded-[20px] bg-bg2 px-8 py-9 shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
        <h1 className="sr-only">{title}</h1>
        <div className="flex justify-center">
          <Link href="/" className="inline-flex min-h-[44px] items-center font-display text-2xl font-bold">
            Review<span className="text-crimson">Phim</span>.vn
          </Link>
        </div>
        <p className="mb-5 text-center text-[12.5px] text-fg3">Nền tảng review &amp; cộng đồng phim Việt</p>
        {children}
        <div className="mt-2 text-center">
          <Link href="/" className="inline-flex min-h-[44px] items-center text-xs text-fg3 hover:text-fg">
            ← Quay về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
