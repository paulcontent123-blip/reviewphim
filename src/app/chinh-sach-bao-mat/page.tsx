import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { LEGAL_EMAIL, LEGAL_OPERATOR, legalRobots } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Chính sách bảo mật",
  description: "Chính sách bảo mật ReviewPhim.vn: dữ liệu chúng tôi thu thập, mục đích, bên thứ ba và quyền của bạn.",
  alternates: { canonical: "/chinh-sach-bao-mat" },
  robots: legalRobots(),
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Chính sách bảo mật">
      <p>
        Chính sách này nói rõ {LEGAL_OPERATOR} (sau đây là &ldquo;chúng tôi&rdquo;) thu thập, dùng và bảo vệ dữ liệu của bạn trên ReviewPhim.vn như
        thế nào.
      </p>

      <h2>1. Dữ liệu chúng tôi thu thập</h2>
      <ul>
        <li>
          <strong>Tài khoản:</strong> email; mật khẩu (dịch vụ đăng nhập lưu dạng mã hóa một chiều, chúng tôi không đọc được); tên hiển thị; thời điểm bạn
          đồng ý điều khoản khi đăng ký bằng email.
        </li>
        <li>
          <strong>Hoạt động của bạn:</strong> điểm số, bài review, tag và các lượt &ldquo;Hữu ích&rdquo;.
        </li>
        <li>
          <strong>Lượt bấm liên kết xem phim hoặc đặt vé:</strong> phim, nền tảng, thời điểm, kèm mã tài khoản nếu bạn đã đăng nhập.
        </li>
        <li>
          <strong>Dữ liệu kỹ thuật:</strong> nhà cung cấp máy chủ có thể ghi nhật ký truy cập như địa chỉ IP và loại trình duyệt. [CẦN XÁC NHẬN]
        </li>
      </ul>

      <h2>2. Mục đích sử dụng</h2>
      <p>
        Vận hành tài khoản; hiển thị review và điểm số; kiểm duyệt và chống lạm dụng; thống kê lượt bấm liên kết tiếp thị để đối soát hoa hồng; hỗ
        trợ bạn khi cần.
      </p>

      <h2>3. Bên thứ ba</h2>
      <ul>
        <li>Supabase: lưu trữ dữ liệu và đăng nhập. Máy chủ đặt tại Nhật Bản.</li>
        <li>Vercel: chạy website. Máy chủ đặt tại Singapore.</li>
        <li>TMDB: nguồn dữ liệu phim. Chúng tôi không gửi dữ liệu cá nhân của bạn cho TMDB.</li>
        <li>YouTube: trang phim có trailer sẽ tải khung phát từ YouTube (miền youtube-nocookie.com).</li>
        <li>Nền tảng xem phim và rạp chiếu: khi bạn bấm liên kết, bạn rời website và áp dụng chính sách của họ.</li>
      </ul>
      <p>
        Dữ liệu của bạn được lưu ở máy chủ ngoài Việt Nam như trên. Chúng tôi không bán dữ liệu cá nhân. [CẦN XÁC NHẬN: yêu cầu pháp lý về chuyển dữ
        liệu ra nước ngoài]
      </p>

      <h2>4. Cookie và bộ nhớ trình duyệt</h2>
      <p>
        Website dùng cookie để giữ phiên đăng nhập của bạn, và lưu trên trình duyệt danh sách tập phim bạn đánh dấu đã xem. Hiện website không dùng
        cookie quảng cáo hay công cụ phân tích; nếu bổ sung, chúng tôi sẽ cập nhật chính sách này trước.
      </p>

      <h2>5. Thời gian lưu</h2>
      <p>
        Dữ liệu tài khoản và hoạt động được lưu cho tới khi bạn yêu cầu xóa. Nhật ký lượt bấm liên kết được giữ để đối soát hoa hồng. [CẦN XÁC
        NHẬN: thời hạn cụ thể]
      </p>

      <h2>6. Quyền của bạn</h2>
      <ul>
        <li>Bạn có thể tự xóa bài và điểm đang hiển thị của mình ngay trên website.</li>
        <li>
          Để xem, sửa hoặc xóa tài khoản và dữ liệu của bạn, hoặc đổi tên hiển thị, hãy gửi email tới {LEGAL_EMAIL}. Chúng tôi xử lý yêu cầu trong
          vòng 30 ngày. [CẦN XÁC NHẬN]
        </li>
      </ul>

      <h2>7. Bảo mật</h2>
      <p>
        Mật khẩu được mã hóa; truy cập dữ liệu được kiểm soát ở tầng cơ sở dữ liệu; kết nối tới website dùng HTTPS. Không có hệ thống nào an toàn
        tuyệt đối, nên chúng tôi không thể bảo đảm tuyệt đối.
      </p>

      <h2>8. Trẻ em</h2>
      <p>Website không dành cho trẻ em dưới độ tuổi quy định. [CẦN XÁC NHẬN: độ tuổi tối thiểu]</p>

      <h2>9. Thay đổi chính sách</h2>
      <p>Ngày cập nhật nằm ở đầu trang. Thay đổi quan trọng sẽ được thông báo trên website.</p>

      <h2>10. Liên hệ</h2>
      <p>
        {LEGAL_OPERATOR}. Email: {LEGAL_EMAIL}.
      </p>
    </LegalPage>
  );
}
