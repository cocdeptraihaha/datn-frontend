import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CreditCard,
  LayoutTemplate,
  Package,
  Search,
  ShoppingBag,
  Store,
} from "lucide-react";
import s from "./landing.module.css";

const DEMO_STORE = "https://nep-nha-qa17.tenantify.id.vn";

const demoLinks = [
  {
    title: "Trang chủ gian hàng",
    copy: "Xem giao diện, danh mục và tìm kiếm sản phẩm.",
    href: `${DEMO_STORE}/`,
    icon: Store,
  },
  {
    title: "Danh mục sản phẩm",
    copy: "Khám phá bộ sưu tập, giá bán và tình trạng hàng.",
    href: `${DEMO_STORE}/collections/all`,
    icon: Search,
  },
  {
    title: "Chi tiết sản phẩm",
    copy: "Xem một sản phẩm và cách khách bắt đầu đặt hàng.",
    href: `${DEMO_STORE}/products/chao-chong-dinh-da-may-26cm`,
    icon: ShoppingBag,
  },
];

const features = [
  {
    title: "Tùy chỉnh giao diện",
    description:
      "Tạo gian hàng theo phong cách của bạn bằng các mẫu giao diện và trình dựng trang kéo thả.",
    details: ["Kéo thả nội dung, ảnh và danh mục", "Xem trước, lưu bản nháp và xuất bản"],
    image: "/marketing/landing-demo-editor.jpg",
    alt: "Giao diện dựng trang của cửa hàng mẫu Bếp Nhà với các khối nội dung và khung xem trước thực tế",
    caption: "Trình dựng giao diện của cửa hàng mẫu",
    icon: LayoutTemplate,
    payment: false,
  },
  {
    title: "Quản lý cửa hàng",
    description:
      "Vận hành cửa hàng tập trung: quản lý sản phẩm, tồn kho, khách hàng và xử lý đơn hàng.",
    details: ["Danh mục, giá bán và biến thể sản phẩm", "Theo dõi đơn hàng và phân quyền nhân viên"],
    image: "/marketing/landing-demo-products.jpg",
    alt: "Giao diện quản lý sản phẩm và biến thể với giá bán, SKU, tồn kho của cửa hàng mẫu Bếp Nhà",
    caption: "Danh sách sản phẩm trong khu quản lý",
    icon: Package,
    payment: false,
  },
  {
    title: "Tích hợp thanh toán đơn giản",
    description:
      "Thiết lập phương thức thanh toán phù hợp với cửa hàng, từ COD đến kết nối chuyển khoản ngân hàng.",
    details: ["Thanh toán khi nhận hàng (COD)", "Theo dõi trạng thái thanh toán theo đơn hàng"],
    image: "/marketing/landing-demo-payment.jpg",
    alt: "Phần lựa chọn phương thức thanh toán khi khách đặt hàng trên cửa hàng mẫu",
    caption: "Giao diện chọn phương thức thanh toán",
    icon: CreditCard,
    payment: true,
  },
];

function Brand() {
  return (
    <Link href="/" className={s.brand} aria-label="Tenantify – Trang chủ">
      <span className={s.mark}>
        <ShoppingBag aria-hidden="true" />
      </span>
      <span>Tenantify</span>
    </Link>
  );
}

export default function MarketingPage() {
  return (
    <div className={s.site}>
      <header className={s.header}>
        <div className={s.shell}>
          <nav className={s.nav} aria-label="Điều hướng chính">
            <Brand />
            <div className={s.navLinks}>
              <a href="#tinh-nang">Tính năng</a>
              <a href="#demo">Cửa hàng demo</a>
              <a href="#bat-dau">Bắt đầu</a>
            </div>
            <div className={s.navActions}>
              <Link href="/auth/login" className={s.login}>Đăng nhập</Link>
              <Link href="/auth/register" className={s.primary}>Tạo cửa hàng</Link>
            </div>
          </nav>
        </div>
      </header>

      <main>
        <section className={s.hero} aria-labelledby="landing-title">
          <div className={`${s.shell} ${s.heroInner}`}>
            <div className={s.heroCopy}>
              <span className={s.eyebrow}><span className={s.eyebrowDot} /> Nền tảng bán hàng trực tuyến</span>
              <h1 className={s.title} id="landing-title">
                Mở cửa hàng online. <span>Quản lý từ một nơi.</span>
              </h1>
              <p className={s.lead}>
                Tạo gian hàng theo phong cách của bạn, quản lý sản phẩm và đơn hàng, thiết lập phương thức thanh toán với Tenantify.
              </p>
              <div className={s.actions}>
                <Link href="/auth/register" className={s.primary}>
                  Tạo cửa hàng <ArrowRight aria-hidden="true" />
                </Link>
                <a href={`${DEMO_STORE}/`} target="_blank" rel="noopener noreferrer" className={s.secondary}>
                  Xem cửa hàng demo <ArrowUpRight aria-hidden="true" />
                </a>
              </div>
              <p className={s.heroNote}>
                <Check aria-hidden="true" /> Khám phá gian hàng mẫu ngay, không cần đăng nhập để xem sản phẩm.
              </p>
            </div>

            <figure className={s.heroVisual}>
              <a className={s.browserFrame} href={`${DEMO_STORE}/`} target="_blank" rel="noopener noreferrer" aria-label="Mở gian hàng mẫu Nếp Nhà">
                <div className={s.browserBar}>
                  <span className={s.browserDots} aria-hidden="true"><i /><i /><i /></span>
                  <span className={s.browserAddress}>nep-nha-qa17.tenantify.id.vn</span>
                  <ArrowUpRight aria-hidden="true" />
                </div>
                <div className={s.heroImage}>
                  <Image src="/marketing/landing-demo-storefront.jpg" alt="Trang chủ thực tế của gian hàng mẫu Nếp Nhà với sản phẩm đồ bếp và giao diện tùy chỉnh" fill preload sizes="(max-width: 900px) calc(100vw - 40px), 650px" />
                </div>
              </a>
              <figcaption className={s.heroCaption}>
                <span><span className={s.liveDot} /> Gian hàng demo Nếp Nhà</span>
                <span>Ảnh chụp giao diện đang hoạt động</span>
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="tinh-nang" className={s.features} aria-labelledby="features-title">
          <div className={s.shell}>
            <div className={s.sectionIntro}>
              <span className={s.sectionLabel}>Dành cho chủ cửa hàng</span>
              <h2 id="features-title">Thiết kế, bán hàng và vận hành</h2>
              <p>Những công cụ thiết thực để bạn xây dựng cửa hàng và phục vụ khách hàng mỗi ngày.</p>
            </div>
            <div className={s.featureGrid}>
              {features.map(({ title, description, details, image, alt, caption, icon: Icon, payment }) => (
                <article key={title} className={s.featureCard}>
                  <div className={payment ? `${s.featureVisual} ${s.paymentVisual}` : s.featureVisual}>
                    <Image src={image} alt={alt} fill sizes="(max-width: 640px) calc(100vw - 40px), (max-width: 950px) 46vw, 400px" />
                  </div>
                  <div className={s.featureBody}>
                    <span className={s.featureCaption}>{caption}</span>
                    <div className={s.featureTitle}>
                      <span className={s.featureIcon}><Icon aria-hidden="true" /></span>
                      <h3>{title}</h3>
                    </div>
                    <p>{description}</p>
                    <ul className={s.checkList}>
                      {details.map((detail) => <li key={detail}><Check aria-hidden="true" />{detail}</li>)}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
            <div className={s.featureFoot}>
              <span>Ảnh chụp giao diện thật từ cửa hàng mẫu.</span>
              <Link href="/auth/login" className={s.textLink}>Đăng nhập để quản lý cửa hàng <ArrowRight aria-hidden="true" /></Link>
            </div>
          </div>
        </section>

        <section id="demo" className={s.demo} aria-labelledby="demo-title">
          <div className={`${s.shell} ${s.demoInner}`}>
            <div className={s.demoCopy}>
              <span className={s.sectionLabel}>Trải nghiệm thực tế</span>
              <h2 id="demo-title">Thử mua sắm như khách của bạn</h2>
              <p>
                Nếp Nhà là gian hàng demo đang hoạt động trên Tenantify. Hãy mở từng trang để xem cách khách hàng tìm hiểu và lựa chọn sản phẩm.
              </p>
              <div className={s.demoLinks}>
                {demoLinks.map(({ title, copy, href, icon: Icon }) => (
                  <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={s.demoLink}>
                    <span className={s.demoIcon}><Icon aria-hidden="true" /></span>
                    <span className={s.demoLinkCopy}><strong>{title}</strong><span>{copy}</span></span>
                    <ArrowUpRight aria-hidden="true" className={s.demoArrow} />
                  </a>
                ))}
              </div>
              <small className={s.demoNote}>Gian hàng sử dụng dữ liệu mẫu để trải nghiệm; bạn không cần tạo đơn hoặc thanh toán khi xem thử.</small>
            </div>
            <figure className={s.demoVisual}>
              <a className={s.catalogFrame} href={`${DEMO_STORE}/collections/all`} target="_blank" rel="noopener noreferrer" aria-label="Mở danh mục sản phẩm thật của cửa hàng mẫu Nếp Nhà">
                <div className={s.catalogImage}>
                  <Image src="/marketing/landing-demo-catalog.jpg" alt="Danh mục sản phẩm thực tế của Nếp Nhà với ảnh, mức giá và thông tin còn hàng của từng sản phẩm" fill sizes="(max-width: 900px) calc(100vw - 40px), 650px" />
                </div>
                <div className={s.catalogFooter}><span>Danh mục sản phẩm · Nếp Nhà</span><span>Xem trực tiếp <ArrowUpRight aria-hidden="true" /></span></div>
              </a>
            </figure>
          </div>
        </section>

        <section id="bat-dau" className={s.start} aria-labelledby="start-title">
          <div className={s.shell}>
            <div className={s.closing}>
              <div>
                <span className={s.sectionLabel}>Bắt đầu với Tenantify</span>
                <h2 id="start-title">Tạo gian hàng của riêng bạn</h2>
                <p>Đăng ký tài khoản, thiết lập tên và địa chỉ cửa hàng, rồi lựa chọn giao diện phù hợp với thương hiệu.</p>
              </div>
              <div className={s.closingActions}>
                <Link href="/auth/register" className={s.primary}>Tạo cửa hàng <ArrowRight aria-hidden="true" /></Link>
                <Link href="/auth/login" className={s.secondary}>Đã có tài khoản? Đăng nhập</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={s.footer}>
        <div className={`${s.shell} ${s.footerInner}`}>
          <Brand />
          <p>Giải pháp tạo và quản lý cửa hàng trực tuyến.</p>
          <div className={s.footerLinks}>
            <a href={`${DEMO_STORE}/`} target="_blank" rel="noopener noreferrer">Cửa hàng demo <ArrowUpRight aria-hidden="true" /></a>
            <Link href="/auth/login">Đăng nhập</Link>
            <Link href="/auth/register">Tạo cửa hàng</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
