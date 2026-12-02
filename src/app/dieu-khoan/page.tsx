import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { LEGAL_EMAIL, LEGAL_OPERATOR, legalRobots } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng",
  description: "Điều khoản sử dụng ReviewPhim.vn: tài khoản, nội dung người dùng đăng, liên kết xem phim và tiếp thị liên kết.",
  alternates: { canonical: "/dieu-khoan" },
  robots: legalRobots(),
};

export default function TermsPage() {
  return (
    <LegalPage title="Điều khoản sử dụng">
      <h2>1. Chấp nhận điều khoản</h2>
      <p>
        ReviewPhim.vn do {LEGAL_OPERATOR} vận hành, là website review và đánh giá phim bằng tiếng Việt, gợi ý nơi xem phim có bản quyền. Khi truy
        cập website hoặc tạo tài khoản, bạn đồng ý với các điều khoản này. Nếu không đồng ý, vui lòng không sử dụng website.
      </p>

      <h2>2. Tài khoản</h2>
      <ul>
        <li>Bạn đăng ký và đăng nhập bằng email và mật khẩu. Hãy dùng thông tin thật và giữ bí mật mật khẩu của mình.</li>
        <li>Bạn chịu trách nhiệm về mọi hoạt động từ tài khoản của bạn.</li>
        <li>Tên hiển thị được đặt một lần khi đăng bài đầu tiên, không được trùng với người khác và không được mạo danh quản trị viên hoặc tổ chức.</li>
      </ul>

      <h2>3. Nội dung bạn đăng</h2>
      <ul>
        <li>Điểm số, bài review, tag và lượt &ldquo;Hữu ích&rdquo; do bạn tạo ra là nội dung của bạn. Bạn chịu trách nhiệm về nội dung đó.</li>
        <li>
          Bạn cho ReviewPhim.vn quyền hiển thị nội dung của bạn trên website (không độc quyền, không thu phí) trong thời gian nội dung còn tồn tại.
        </li>
        <li>
          Không đăng nội dung vi phạm pháp luật, xúc phạm, quấy rối, spam hoặc quảng cáo, thông tin cá nhân của người khác, đường dẫn tới bản phim
          vi phạm bản quyền, hoặc nội dung sao chép khi chưa được phép. Bài có tiết lộ nội dung phim phải được đánh dấu.
        </li>
        <li>Quản trị viên có thể ẩn bài vi phạm. Bạn có thể tự xóa bài và điểm đang hiển thị của chính mình.</li>
        <li>Chúng tôi có thể tạm dừng chức năng chấm điểm, viết review và &ldquo;Hữu ích&rdquo; khi cần, việc đọc review vẫn được giữ.</li>
      </ul>

      <h2>4. Liên kết xem phim và tiếp thị liên kết</h2>
      <ul>
        <li>ReviewPhim.vn không phát và không lưu trữ phim. Website chỉ dẫn tới các nền tảng xem phim và rạp chiếu của bên thứ ba.</li>
        <li>
          Một số liên kết &ldquo;Xem&rdquo; và &ldquo;Đặt vé&rdquo; là liên kết tiếp thị: chúng tôi có thể nhận hoa hồng khi bạn đăng ký hoặc mua
          hàng qua liên kết đó.
        </li>
        <li>
          Nội dung, giá và chất lượng dịch vụ của bên thứ ba do họ chịu trách nhiệm. Thông tin về nơi xem có thể đã thay đổi khi bạn truy cập.
        </li>
      </ul>

      <h2>5. Dữ liệu phim</h2>
      <p>
        Thông tin phim, ảnh poster và dữ liệu diễn viên lấy từ TMDB và thuộc quyền của chủ sở hữu tương ứng. This website uses TMDB and the TMDB
        APIs but is not endorsed, certified, or otherwise approved by TMDB.
      </p>

      <h2>6. Miễn trừ trách nhiệm</h2>
      <p>
        Review và điểm số là ý kiến cá nhân của người dùng, không phải lời khuyên. Website được cung cấp &ldquo;như hiện có&rdquo;; chúng tôi cố
        gắng giữ thông tin chính xác nhưng không bảo đảm website luôn hoạt động liên tục hoặc không có sai sót. Giới hạn trách nhiệm theo quy định
        pháp luật hiện hành. [CẦN XÁC NHẬN: câu chữ pháp lý]
      </p>

      <h2>7. Thay đổi điều khoản</h2>
      <p>
        Chúng tôi có thể cập nhật điều khoản này; ngày cập nhật nằm ở đầu trang. Bạn tiếp tục sử dụng website sau khi điều khoản thay đổi nghĩa là
        bạn chấp nhận bản mới. Pháp luật áp dụng: pháp luật Việt Nam. [CẦN XÁC NHẬN]
      </p>

      <h2>8. Liên hệ</h2>
      <p>
        {LEGAL_OPERATOR}. Email: {LEGAL_EMAIL}.
      </p>
    </LegalPage>
  );
}
