import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  LayoutTemplate,
  Package,
  Receipt,
  ShoppingBag,
  Users,
} from "lucide-react";
import s from "./landing.module.css";

export default function MarketingPage() {
  return (
    <div className={s.site}>
      <header className={s.header}>
        <div className={s.shell}>
          <nav className={s.nav} aria-label="Điều hướng chính">
            <Link href="/" className={s.brand}>
              <span className={s.mark}>
                <ShoppingBag aria-hidden="true" />
              </span>
              <span>Tenantify</span>
            </Link>

            <div className={s.navLinks}>
              <a href="#tinh-nang">Tính năng</a>
              <a href="#bat-dau">Bắt đầu</a>
            </div>

            <div className={s.navActions}>
              <Link href="/auth/login" className={s.login}>
                Đăng nhập
              </Link>
              <Link href="/auth/register" className={s.primary}>
                Tạo cửa hàng
              </Link>
            </div>
          </nav>
        </div>
      </header>

      <main>
        <section className={s.hero}>
          <div className={s.shell}>
            <div className={s.heroInner}>
              <div className={s.heroCopy}>
                <h1 className={s.title}>
                  Mở cửa hàng.
                  <span className={s.accent}>Bán theo cách bạn.</span>
                </h1>
                <p className={s.lead}>
                  Tạo gian hàng theo phong cách riêng, đăng sản phẩm và theo dõi đơn hàng
                  ngay trong Tenantify.
                </p>

                <div className={s.actions}>
                  <Link href="/auth/register" className={s.primary}>
                    Tạo cửa hàng
                    <ArrowRight aria-hidden="true" />
                  </Link>
                  <a href="#tinh-nang" className={s.secondary}>
                    Xem tính năng
                  </a>
                </div>
              </div>

              <div className={s.heroStage}>
                <div className={s.preview}>
                  <div className={s.previewBar}>
                    <span className={s.previewName}>KIN Audio</span>
                    <span className={s.previewLabel}>Cửa hàng mẫu</span>
                  </div>

                  <div className={s.photo}>
                    <Image
                      src="/marketing/tenantify-studio.webp"
                      alt="Tai nghe màu graphite trên bục trưng bày, với vòng sáng xanh phía sau"
                      fill
                      sizes="(max-width: 640px) calc(100vw - 40px), (max-width: 900px) calc(100vw - 64px), (max-width: 1320px) 46vw, 600px"
                      preload
                    />
                    <div className={s.previewCopy}>
                      <h2>Studio One</h2>
                      <p>Tai nghe không dây</p>
                      <span>2.490.000 ₫</span>
                    </div>
                  </div>
                </div>

                <div className={s.orderCard}>
                  <Receipt aria-hidden="true" />
                  <span>Đơn hàng mẫu</span>
                  <span className={s.badge}>Đã thanh toán</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="tinh-nang" className={s.features}>
          <div className={s.shell}>
            <div className={s.sectionIntro}>
              <h2>Công cụ vận hành cửa hàng</h2>
            </div>

            <div className={s.featureGrid}>
              <article className={s.featureCard}>
                <span className={s.featureIcon}>
                  <LayoutTemplate aria-hidden="true" />
                </span>
                <h3>Dựng trang bằng Puck</h3>
                <p>
                  Kéo thả các khối nội dung để tạo trang chủ và trang giới thiệu cho cửa
                  hàng.
                </p>
              </article>

              <article className={s.featureCard}>
                <span className={s.featureIcon}>
                  <Package aria-hidden="true" />
                </span>
                <h3>Sản phẩm và đơn hàng</h3>
                <p>
                  Thêm sản phẩm, cập nhật danh mục và theo dõi trạng thái đơn hàng của
                  khách.
                </p>
              </article>

              <article className={s.featureCard}>
                <span className={s.featureIcon}>
                  <Users aria-hidden="true" />
                </span>
                <h3>Quản trị theo cửa hàng</h3>
                <p>
                  Mỗi cửa hàng có gian hàng và khu quản trị riêng, tách biệt dữ liệu với
                  cửa hàng khác.
                </p>
              </article>

              <article className={s.featureCard}>
                <span className={s.featureIcon}>
                  <CreditCard aria-hidden="true" />
                </span>
                <h3>COD và SePay sandbox</h3>
                <p>
                  Nhận thanh toán khi giao hàng hoặc thử nghiệm chuyển khoản qua SePay ở
                  môi trường sandbox.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section id="bat-dau" className={s.steps}>
          <div className={s.shell}>
            <div className={s.sectionIntro}>
              <h2>Bắt đầu trong ba bước</h2>
            </div>

            <ol className={s.stepGrid}>
              <li className={s.step}>
                <span className={s.stepIndex} aria-hidden="true">
                  01
                </span>
                <h3>Tạo tài khoản</h3>
                <p>Đăng ký, đặt tên cửa hàng và chọn địa chỉ gian hàng cho bạn.</p>
              </li>
              <li className={s.step}>
                <span className={s.stepIndex} aria-hidden="true">
                  02
                </span>
                <h3>Thêm sản phẩm</h3>
                <p>Nhập sản phẩm, giá và danh mục, rồi sắp xếp trang bán hàng theo ý bạn.</p>
              </li>
              <li className={s.step}>
                <span className={s.stepIndex} aria-hidden="true">
                  03
                </span>
                <h3>Nhận đơn</h3>
                <p>Khách đặt hàng, bạn theo dõi và xử lý đơn ngay trong khu quản trị.</p>
              </li>
            </ol>

            <div className={s.closing}>
              <h2>Sẵn sàng mở cửa hàng?</h2>
              <Link href="/auth/register" className={s.primary}>
                Tạo cửa hàng
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={s.footer}>
        <div className={s.shell}>
          <div className={s.footerInner}>
            <Link href="/" className={s.brand}>
              <span className={s.mark}>
                <ShoppingBag aria-hidden="true" />
              </span>
              <span>Tenantify</span>
            </Link>
            <Link href="/auth/login" className={s.login}>
              Đăng nhập
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
