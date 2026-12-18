import Link from "next/link";
import { watchEnabled } from "@/lib/features";
import { LEGAL_PAGES } from "@/lib/legal";

export function Footer() {
  return (
    <footer className="mt-8 border-t border-line bg-bg3 text-xs leading-relaxed text-fg2">
      <div className="wrap space-y-2">
        <nav aria-label="Điều khoản và chính sách" className="flex flex-wrap gap-x-5">
          {LEGAL_PAGES.map((page) => (
            <Link key={page.path} href={page.path} prefetch={false} className="inline-flex min-h-[44px] items-center font-semibold underline">
              {page.title}
            </Link>
          ))}
        </nav>
        {watchEnabled() ? (
          <p>Một số liên kết &ldquo;Xem&rdquo; và &ldquo;Đặt vé&rdquo; là liên kết tiếp thị: ReviewPhim.vn có thể nhận hoa hồng.</p>
        ) : (
          <p>ReviewPhim.vn chỉ đăng review, điểm đánh giá và bình luận về phim; web không phát phim.</p>
        )}
        <p>This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p>
      </div>
    </footer>
  );
}
