import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { showDemoSections } from "@/lib/demo-sections";
import { PARTNER_FORMS, partnerEmail, partnerMailto, showPartner } from "@/lib/partner";

export const metadata: Metadata = {
  title: "Hợp tác & Đối tác",
  description: "Các hình thức hợp tác với ReviewPhim.vn: nhà phát hành, nền tảng streaming, rạp chiếu, brand, creator, trường đại học.",
  alternates: { canonical: "/hop-tac" },
};

/** Trang tĩnh giới thiệu hình thức hợp tác (T53). Chưa có email liên hệ thì bản thật không có trang này. */
export default function PartnerPage() {
  const email = partnerEmail();
  if (!showPartner(email, showDemoSections())) notFound();
  return (
    <div className="wrap">
      <h1 className="sec-title mb-2">Hợp tác & Đối tác</h1>
      <p className="mb-6 max-w-2xl text-sm leading-relaxed text-fg2">
        ReviewPhim.vn là nơi đọc review, xem điểm đánh giá của người xem và tìm nơi xem phim có bản quyền. Chúng tôi mở rộng hợp tác với các đơn vị trong ngành điện ảnh. ReviewPhim.vn không phát phim; liên kết chỉ dẫn tới nền tảng có bản quyền.
      </p>
      <h2 className="sec-title mb-3 text-lg">Hình thức hợp tác</h2>
      <ul className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PARTNER_FORMS.map((f) => (
          <li key={f.title} className="card p-4">
            <p aria-hidden className="text-2xl">
              {f.icon}
            </p>
            <h3 className="mt-1 font-display font-bold">{f.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-fg2">{f.text}</p>
          </li>
        ))}
      </ul>
      {email ? (
        <a href={partnerMailto(email)} className="btn-gold">
          <span aria-hidden>📩 </span>Gửi đề xuất
        </a>
      ) : (
        <p className="card p-4 text-sm text-fg2">Bản xem trước: chưa đặt email liên hệ (NEXT_PUBLIC_PARTNER_EMAIL) nên chưa có nút gửi đề xuất.</p>
      )}
    </div>
  );
}
