# DATN - E-Commerce Multi-Tenant Frontend (Next.js View Layer)

Dự án Frontend Next.js đóng vai trò **Tầng View (View Layer)** trong kiến trúc **MVC** của hệ thống E-Commerce Multi-Tenant:
- **Tenant Storefront View**: Giao diện mua sắm dành cho khách hàng của từng tenant (xem catalog, collections, giỏ hàng, checkout, tracking đơn hàng).
- **Tenant Merchant Admin View**: Giao diện bảng điều khiển toàn diện dành cho chủ shop / người quản lý tenant (quản lý sản phẩm, metafields, đa kho hàng, xử lý đơn & split fulfillment, marketing, cài đặt app & hóa đơn).
*(Lưu ý: Giao diện **Super Admin** quản lý toàn sàn được xây dựng trực tiếp bằng **Blade Views** trên project Laravel Backend).*

---

## 1. Vị Trí Của Next.js Trong Mô Hình MVC

```
                                  [ VIEW LAYER ]
   ┌───────────────────────────────────────────────────────────────────────────┐
   │                           Next.js App Router                              │
   │                                                                           │
   │   ┌─────────────────────────────┐         ┌─────────────────────────────┐ │
   │   │     Tenant Admin View       │         │   Tenant Storefront View    │ │
   │   │   (admin.shop.domain.com)   │         │      (shop.domain.com)      │ │
   │   │  - Quản trị Catalog, Kho    │         │  - Mua sắm Catalog, Bộ ST   │ │
   │   │  - Xử lý Đơn, Tách kiện    │         │  - Giỏ hàng & Checkout Flow │ │
   │   │  - Báo cáo, App Store, Zalo │         │  - Tra cứu đơn & Tra cứu BH │ │
   │   └──────────────┬──────────────┘         └──────────────┬──────────────┘ │
   └──────────────────┼───────────────────────────────────────┼────────────────┘
                      │                                       │
                      └───────────────────┬───────────────────┘
                                          │ REST API Requests (JSON)
                                          │ Gửi kèm header `Host: {tenant_domain}`
                                          ▼
                      ┌───────────────────────────────────────┐
                      │          [ CONTROLLER LAYER ]         │
                      │         (Laravel Controllers)         │
                      └───────────────────────────────────────┘
```

---

## 2. Tech Stack Sử Dụng

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **UI & Styling**: React 19, Tailwind CSS v4, Lucide React (Icons), Radix UI / Shadcn primitives
- **State Management**: Zustand (Quản lý trạng thái: Giỏ hàng, Checkout Session, Auth Session)
- **Data Fetching & Caching**: TanStack Query (React Query) + Axios (Tự động truyền `Host` header định danh tenant và Sanctum Bearer Token)
- **Notification & Utils**: `sonner` (Toasts), `clsx`, `tailwind-merge`, `date-fns`

---

## 3. Cấu Trúc Thư Mục Tầng View (View Project Structure)

```
frontend/
├── src/
│   ├── app/
│   │   ├── (admin)/                    # View Group dành cho Tenant Merchant Admin
│   │   │   ├── products/               # Quản lý Sản phẩm, Biến thể, Metafields
│   │   │   ├── collections/            # Quản lý Bộ sưu tập (Manual & Smart rules)
│   │   │   ├── inventory/              # Quản lý Tồn kho đa điểm (Locations, Transfers)
│   │   │   ├── orders/                 # Quản lý Đơn hàng, Tách kiện (Fulfillments), Hoàn tiền (Refunds)
│   │   │   ├── discounts/              # Cài đặt Mã giảm giá & Promotion rules
│   │   │   ├── customers/              # Quản lý Khách hàng & Phân khúc (Segments)
│   │   │   ├── apps/                   # App Store & Cài đặt ứng dụng bên thứ ba
│   │   │   ├── settings/               # Cấu hình Shop, Hóa đơn VAT, Đơn vị vận chuyển (GHN/GHTK)
│   │   │   └── layout.tsx
│   │   ├── (storefront)/               # View Group dành cho Khách hàng mua sắm
│   │   │   ├── collections/[slug]/     # Xem theo Bộ sưu tập
│   │   │   ├── products/[slug]/        # Chi tiết sản phẩm, chọn biến thể, Metafields specs
│   │   │   ├── cart/                   # Giỏ hàng
│   │   │   ├── checkout/[token]/       # Luồng thanh toán, tính ship, cổng VNPay/MoMo/VietQR
│   │   │   ├── account/                # Lịch sử đơn hàng, sổ địa chỉ, điểm thưởng
│   │   │   ├── tracking/               # Tra cứu hành trình đơn giao hàng trực tiếp
│   │   │   └── layout.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/                     # UI Components dùng chung (Button, Modal, Table, Drawer, Form)
│   ├── lib/                            # Axios API client, Query client, Helper format tiền tệ VND
│   ├── stores/                         # Zustand Stores (cartStore, checkoutStore, authStore)
│   ├── types/                          # TypeScript Interfaces ánh xạ từ Database Schema
│   └── middleware.ts                   # Phân giải Host domain -> Rewrite vào đúng route group
├── package.json
└── tsconfig.json
```

---

## 4. Lộ Trình Phát Triển Tầng View (Roadmap)

- [x] **Phase 1: Foundation Setup**: Khởi tạo Next.js 16, TypeScript, Tailwind CSS v4, Zustand, Axios, Lucide React.
- [ ] **Phase 2: Subdomain Routing & Tenant Resolution Middleware**:
  - [ ] Nhận diện Host header: `shop.domain.com` (Storefront) vs `admin.shop.domain.com` (Merchant Admin).
  - [ ] Rewrite URL nội bộ đến route group tương ứng (`(storefront)` hoặc `(admin)`).
- [ ] **Phase 3: Merchant Onboarding & Auth Portal**:
  - [ ] Form đăng ký platform user & khởi tạo store mới.
  - [ ] Màn hình đăng nhập Tenant Admin với phân quyền vai trò (Owner/Staff).
- [ ] **Phase 4: Storefront & Admin Catalog View (Shopify-like)**:
  - [ ] **Admin**: Màn hình CRUD Sản phẩm đa biến thể (Color, Size, SKU, Giá vốn), Quản lý Bộ sưu tập (Collections - Manual/Rule-based), Custom Metafields editor.
  - [ ] **Storefront**: Trang chủ, Danh mục, Trang bộ sưu tập, Bộ lọc EAV specs, Trang chi tiết sản phẩm (PDP) với thư viện ảnh và chọn biến thể.
- [ ] **Phase 5: Multi-Location Inventory View**:
  - [ ] **Admin**: Quản lý đa kho hàng (Locations), Theo dõi tồn kho (`on_hand`, `committed`, `available`, `incoming`), Phiếu điều chuyển hàng nội bộ (`StockTransfer`).
- [ ] **Phase 6: Cart & Modern Checkout Flow**:
  - [ ] **Storefront**: Giỏ hàng trượt (Cart Drawer) với Zustand.
  - [ ] **Storefront**: Trang Checkout độc lập (`checkout/[token]`), tự động tính phí vận chuyển GHN/GHTK, áp dụng voucher, chọn cổng thanh toán VNPay / MoMo / VietQR / COD.
- [ ] **Phase 7: Order Management & Split Fulfillment View**:
  - [ ] **Admin**: Quản lý danh sách đơn hàng, Tra cứu lịch sử dòng tiền (`OrderTransaction`), Tách kiện giao từ nhiều kho (`Fulfillments`), In phiếu gửi hàng.
  - [ ] **Admin**: Màn hình xử lý hoàn tiền (`Refunds`) & Tiếp nhận hàng đổi trả (`OrderReturns`).
  - [ ] **Storefront**: Trang tra cứu hành trình đơn giao (`ShipmentTrackingEvent`).
- [ ] **Phase 8: Promotions & Customer Engagement View**:
  - [ ] **Admin**: Trình tạo chương trình khuyến mãi linh hoạt (Percent, Fixed, BOGO, Free Ship), Tạo phân khúc khách hàng (`CustomerSegments`).
  - [ ] **Storefront**: Tài khoản khách hàng, Ví điểm thưởng tích lũy (`LoyaltyTransactions`), Form đánh giá sản phẩm có kèm ảnh.
- [ ] **Phase 9: Vietnam Localization & Omnichannel Settings**:
  - [ ] **Admin**: Cài đặt kết nối Hóa đơn điện tử VAT (E-invoice), Cấu hình thông báo Zalo ZNS / SMS, Cài đặt kết nối tài khoản GHN / GHTK / Viettel Post.
  - [ ] **Admin**: Màn hình Quản lý Kênh bán hàng (POS, TikTok Shop, Shopee).
- [ ] **Phase 10: App Store & Analytics Dashboard**:
  - [ ] **Admin**: Giao diện App Store nội bộ, Quản lý các ứng dụng bên thứ 3 đã cài đặt và cấu hình webhook.
  - [ ] **Admin**: Dashboard báo cáo doanh thu, lợi nhuận gộp, phân tích phễu chuyển đổi (Traffic -> View -> Cart -> Checkout -> Purchase).
