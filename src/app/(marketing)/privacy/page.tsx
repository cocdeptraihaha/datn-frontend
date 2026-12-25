import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import s from "./privacy.module.css";

export const metadata: Metadata = {
  title: "Chính sách bảo mật | Tenantify",
  description: "Thông tin về cách Tenantify xử lý dữ liệu tài khoản, cửa hàng, đơn hàng và các dịch vụ liên quan.",
};

const sections = [
  { id: "du-lieu", title: "1. Thông tin được xử lý" },
  { id: "muc-dich", title: "2. Mục đích sử dụng và phạm vi truy cập" },
  { id: "phien", title: "3. Đăng nhập, phiên làm việc và bảo vệ truy cập" },
  { id: "dich-vu", title: "4. Thanh toán và các dịch vụ liên quan" },
  { id: "nhat-ky", title: "5. Nhật ký, lưu trữ và quản lý thông tin" },
  { id: "ho-tro", title: "6. Hỗ trợ và phạm vi của chính sách" },
];

export default function PrivacyPage() {
  return (
    <div className={s.site}>
      <header className={s.header}>
        <nav className={s.nav} aria-label="Điều hướng chính">
          <Link href="/" className={s.brand} aria-label="Tenantify – Trang chủ">
            <span className={s.mark}><ShoppingBag aria-hidden="true" /></span>
            Tenantify
          </Link>
          <Link href="/auth/login" className={s.back}><ArrowLeft aria-hidden="true" /> Đăng nhập</Link>
        </nav>
      </header>
      <main className={s.main}>
        <article className={s.article} aria-labelledby="privacy-title">
          <div className={s.intro}>
            <span className={s.kicker}>Thông tin về xử lý dữ liệu</span>
            <h1 id="privacy-title">Chính sách bảo mật</h1>
            <p>
              Tenantify là hệ thống hỗ trợ tạo và vận hành nhiều cửa hàng trực tuyến. Trang này mô tả cách phiên bản hiện tại xử lý thông tin khi bạn tạo tài khoản, quản lý cửa hàng hoặc mua sắm tại một gian hàng trên hệ thống.
            </p>
            <p className={s.note}>
              Chính sách này mô tả cách hệ thống hoạt động, không thay thế thông báo riêng của từng cửa hàng hay của dịch vụ bên ngoài mà bạn lựa chọn sử dụng.
            </p>
          </div>
          <nav className={s.toc} aria-label="Nội dung chính sách">
            <p>Nội dung</p>
            <ol>{sections.map(({ id, title }) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ol>
          </nav>

          <section id="du-lieu" className={s.section} aria-labelledby="data-heading">
            <h2 id="data-heading">1. Thông tin được xử lý</h2>
            <ul>
              <li><strong>Tài khoản quản lý cửa hàng:</strong> họ tên, email, thông tin mật khẩu, xác minh email, thông tin đăng nhập và vai trò được cấp. Hệ thống cũng xử lý thông tin lời mời nhân viên khi bạn sử dụng chức năng phân quyền.</li>
              <li><strong>Cửa hàng:</strong> tên và địa chỉ gian hàng, giao diện, hình ảnh, sản phẩm, danh mục, tồn kho, cấu hình bán hàng và thông tin gói dịch vụ.</li>
              <li><strong>Khách mua hàng:</strong> email dùng để đăng nhập bằng mã xác minh; họ tên, số điện thoại, địa chỉ giao hàng, thông tin giỏ hàng, sản phẩm đã đặt, ghi chú đơn hàng, đánh giá hoặc yêu cầu hỗ trợ mà bạn cung cấp.</li>
              <li><strong>Đơn hàng, thanh toán và đổi trả:</strong> giá trị đơn hàng, phí vận chuyển, giảm giá, phương thức thanh toán, trạng thái xử lý, tham chiếu giao dịch và chứng từ liên quan. Khi có yêu cầu hoàn tiền hoặc đổi trả, hệ thống có thể xử lý thông tin tài khoản nhận hoàn tiền, hình ảnh, video hoặc chứng từ do người dùng tải lên.</li>
            </ul>
          </section>

          <section id="muc-dich" className={s.section} aria-labelledby="purpose-heading">
            <h2 id="purpose-heading">2. Mục đích sử dụng và phạm vi truy cập</h2>
            <p>Thông tin được sử dụng để xác minh tài khoản, cung cấp phiên đăng nhập, hiển thị và quản lý gian hàng, xử lý giỏ hàng, đơn hàng, giao hàng, thanh toán, đổi trả, báo cáo vận hành và hỗ trợ người dùng.</p>
            <p>Hệ thống phân biệt dữ liệu tài khoản và quản lý nền tảng với dữ liệu nghiệp vụ của từng cửa hàng. Khách mua hàng truy cập tài khoản và đơn hàng của mình; chủ cửa hàng và nhân viên được truy cập dữ liệu cửa hàng theo vai trò, quyền đã cấp và ngữ cảnh cửa hàng. Một số chức năng vận hành nền tảng được cấp quyền riêng để quản lý cửa hàng, gói dịch vụ, hỗ trợ hoặc kiểm tra hoạt động hệ thống.</p>
            <p>Thông tin sản phẩm, giao diện và hình ảnh được chủ cửa hàng xuất bản có thể hiển thị công khai trên gian hàng. Dữ liệu hồ sơ khách hàng, đơn hàng và chứng từ được xử lý qua các chức năng có phạm vi truy cập tương ứng; không nên đưa thông tin cá nhân không cần thiết vào nội dung xuất bản công khai.</p>
          </section>

          <section id="phien" className={s.section} aria-labelledby="session-heading">
            <h2 id="session-heading">3. Đăng nhập, phiên làm việc và bảo vệ truy cập</h2>
            <p>Tài khoản quản lý đăng nhập bằng email và mật khẩu; đăng ký tài khoản sử dụng mã xác minh email. Khách mua hàng đăng nhập bằng mã xác minh gửi qua email tại gian hàng. Mã nguồn hiện tại lưu mật khẩu quản lý và mã xác minh dưới dạng băm, đồng thời sử dụng mã phiên có thời hạn và cơ chế thu hồi khi đăng xuất. Việc đặt lại mật khẩu tài khoản quản lý cũng có cơ chế thu hồi mã phiên cũ.</p>
            <p>Trình duyệt sử dụng bộ nhớ cục bộ và bộ nhớ phiên để duy trì thông tin như mã phiên đăng nhập, cửa hàng đang chọn, mã giỏ hàng, lựa chọn giao diện và thông tin phiên thanh toán cần thiết. Một số chức năng có thể sử dụng cookie theo cấu hình của hệ thống. Việc xóa bộ nhớ trình duyệt có thể làm mất trạng thái đăng nhập hoặc giỏ hàng.</p>
            <p>Không chia sẻ mật khẩu, mã xác minh hoặc mã phiên đăng nhập với người khác. Số tài khoản và tên chủ tài khoản được cung cấp trong yêu cầu hoàn tiền được mã nguồn thiết lập lưu với cơ chế mã hóa theo trường dữ liệu. Các cơ chế xác thực, phân quyền và phân tách cửa hàng nhằm giới hạn truy cập đúng phạm vi; điều này không đồng nghĩa mọi dữ liệu đều được mã hóa hoặc hệ thống không có rủi ro.</p>
          </section>

          <section id="dich-vu" className={s.section} aria-labelledby="services-heading">
            <h2 id="services-heading">4. Thanh toán và các dịch vụ liên quan</h2>
            <ul>
              <li><strong>Thanh toán:</strong> với COD, hệ thống theo dõi trạng thái thu tiền, đối soát và đơn hàng. Khi cửa hàng có cấu hình chuyển khoản phù hợp, quy trình liên kết SePay Bank Hub có thể chuyển người dùng tới trang của dịch vụ, trao đổi thông tin kết nối ngân hàng, số tiền, nội dung, tham chiếu và trạng thái giao dịch để đối chiếu thanh toán. Phiên bản hiện tại có tích hợp thử nghiệm; giao diện hoặc trạng thái thử nghiệm không đồng nghĩa với giao dịch tiền thật.</li>
              <li><strong>Email và tệp:</strong> email xác minh và liên kết đặt lại mật khẩu sử dụng dịch vụ gửi email được cấu hình. Hình ảnh sản phẩm/gian hàng được lưu trong kho tệp được cấu hình, có thể là ổ lưu trữ cục bộ hoặc dịch vụ lưu trữ đối tượng. Tệp chứng cứ đổi trả và chứng từ hoàn tiền có cơ chế truy cập theo phạm vi nghiệp vụ.</li>
              <li><strong>Tính năng AI:</strong> khi được bật và cấu hình, một số yêu cầu như câu hỏi, nội dung, mô tả sản phẩm, ngữ cảnh liên quan hoặc hình ảnh được chọn có thể được chuyển đến API Gemini hoặc dịch vụ xử lý/tìm kiếm được cấu hình để tạo kết quả. Không nhập mật khẩu, mã xác minh, thông tin ngân hàng hoặc dữ liệu cá nhân không cần thiết vào các yêu cầu AI.</li>
            </ul>
            <p>Các dịch vụ bên ngoài có điều kiện và cách xử lý dữ liệu riêng. Việc từng dịch vụ thực sự hoạt động phụ thuộc vào cấu hình và môi trường đang sử dụng.</p>
          </section>

          <section id="nhat-ky" className={s.section} aria-labelledby="storage-heading">
            <h2 id="storage-heading">5. Nhật ký, lưu trữ và quản lý thông tin</h2>
            <p>Hệ thống có thể ghi nhận thông tin hoạt động như thời gian, địa chỉ IP, loại trình duyệt, tài khoản và vai trò, thao tác, đối tượng liên quan, kết quả hoặc thông tin lỗi để hỗ trợ kiểm tra truy cập, truy vết và xử lý sự cố. Cấu hình ghi nhật ký và lưu trữ có thể khác nhau giữa các môi trường.</p>
            <p>Thông tin đơn hàng, chứng từ và lịch sử hoạt động có thể cần được giữ lại để phục vụ xử lý nghiệp vụ và đối chiếu. Phiên bản hiện tại không công bố thời hạn lưu trữ cố định cho tất cả các loại dữ liệu hoặc cơ chế tự động xóa toàn bộ thông tin khi có yêu cầu.</p>
            <p>Bạn có thể sử dụng các chức năng hiện có để cập nhật hồ sơ và địa chỉ của mình, đăng xuất hoặc đặt lại mật khẩu tài khoản quản lý. Những yêu cầu xử lý thông tin khác cần được xem xét theo phạm vi dữ liệu và nghiệp vụ liên quan.</p>
          </section>

          <section id="ho-tro" className={s.section} aria-labelledby="support-heading">
            <h2 id="support-heading">6. Hỗ trợ và phạm vi của chính sách</h2>
            <p>Với thông tin liên quan đến một đơn hàng, bạn có thể sử dụng chức năng hỗ trợ của gian hàng hoặc liên hệ với chủ cửa hàng qua kênh được cung cấp. Chủ cửa hàng có thể gửi yêu cầu hỗ trợ trong khu quản lý hoặc sử dụng địa chỉ hỗ trợ đang được hiển thị trên trang đăng nhập: <a href="mailto:support@tenantify.vn">support@tenantify.vn</a>.</p>
            <p>Gian hàng demo nhằm minh họa hoạt động của hệ thống; không nên sử dụng thông tin cá nhân hoặc thông tin thanh toán thật khi trải nghiệm. Nội dung này mô tả cách phiên bản hiện tại xử lý dữ liệu; không phải chứng nhận tuân thủ pháp lý. Khi phạm vi vận hành thay đổi, nội dung chính sách và quy trình xem xét yêu cầu về dữ liệu cần được rà soát.</p>
          </section>
          <div className={s.end}>
            <Link href="/" className={s.secondary}>Trang chủ Tenantify</Link>
            <Link href="/auth/login" className={s.primary}>Quay lại đăng nhập</Link>
          </div>
        </article>
      </main>
      <footer className={s.footer}>Tenantify · Thông tin về xử lý dữ liệu</footer>
    </div>
  );
}
