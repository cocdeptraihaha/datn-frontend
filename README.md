# DATN - E-Commerce Multi-Tenant Frontend (Next.js View Layer)

Dự án Frontend Next.js đóng vai trò **Tầng View (View Layer)** trong kiến trúc **MVC** của hệ thống E-Commerce Multi-Tenant:
- **Tenant Storefront View**: Giao diện mua sắm dành cho khách hàng của từng tenant (xem catalog, collections, giỏ hàng, checkout, tracking đơn hàng).
- **Tenant Merchant Admin View**: Giao diện bảng điều khiển toàn diện dành cho chủ shop / người quản lý tenant (quản lý sản phẩm, metafields, đa kho hàng, xử lý đơn & split fulfillment, marketing, cài đặt app & hóa đơn).
*(Lưu ý: Giao diện **Super Admin** quản lý toàn sàn được xây dựng trực tiếp bằng **Blade Views** trên project Laravel Backend).*

---

## 1. Vị Trí Của Next.js Trong Mô Hình MVC

![Kiến trúc Frontend Next.js](docs/architecture.svg)

---

## 2. Tech Stack Sử Dụng

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **UI & Styling**: React 19, Tailwind CSS v4, Lucide React (Icons), Radix UI / Shadcn primitives
- **State Management**: Zustand / Local React State (Giỏ hàng, Checkout Session, Auth Session)
- **Data Fetching & Caching**: Axios (Tự động truyền `Host` header / dynamic Base URL định danh tenant, `X-Cart-Session` header và Sanctum Bearer Token)
- **Notification & Utils**: `sonner` (Toasts), `clsx`, `tailwind-merge`

---

## 3. Cấu Trúc Thư Mục Tầng View (View Project Structure)

```
frontend/
├── src/
│   ├── app/
│   │   ├── admin/                      # View Group dành cho Tenant Merchant Admin
│   │   │   ├── categories/             # Quản lý danh mục EAV lồng nhau
│   │   │   ├── attributes/             # Quản lý thuộc tính và giá trị biến thể
│   │   │   ├── products/               # Quản lý Sản phẩm, Biến thể, SKU
│   │   │   │   └── new/                # Tạo sản phẩm, ma trận biến thể, EAV specs
│   │   │   ├── media/                  # Kho ảnh & media sản phẩm
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx                # Dashboard tổng quan
│   │   ├── auth/                       # Phân hệ xác thực & Onboarding
│   │   │   ├── login/                  # Đăng nhập Merchant Admin
│   │   │   ├── register/               # Đăng ký tài khoản chủ sàn
│   │   │   └── create-store/           # Khởi tạo store & subdomain
│   │   ├── cart/                       # Trang xem giỏ hàng độc lập
│   │   ├── checkout/                   # Luồng thanh toán đơn hàng
│   │   │   ├── success/                # Màn hình đặt hàng thành công & copy mã đơn
│   │   │   └── page.tsx
│   │   ├── products/[identifier]/      # Chi tiết sản phẩm PDP, chọn biến thể & EAV specs
│   │   ├── layout.tsx
│   │   └── page.tsx                    # Landing Page nền tảng SaaS & Storefront Home
│   ├── components/
│   │   ├── admin/                      # Components quản trị (AdminSidebar, AdminHeader)
│   │   └── storefront/                 # Components Storefront (StoreHeader, ProductCard, CartDrawer)
│   ├── lib/                            # Axios API client đa tenant, helper session
│   └── types/
├── package.json
└── tsconfig.json
```

---

## 4. Lộ Trình Phát Triển Tầng View (Roadmap)

- [x] **Phase 1: Foundation Setup**: Khởi tạo Next.js 16, TypeScript, Tailwind CSS v4, Axios, Lucide React.
- [x] **Phase 3: Merchant Onboarding & Auth Portal**:
  - [x] Form đăng ký platform user & khởi tạo store mới (`/auth/register`, `/auth/create-store`).
  - [x] Màn hình đăng nhập Tenant Admin với phân quyền vai trò (`/auth/login`).
- [x] **Phase 4: Tenant Merchant Admin Catalog Portal**:
  - [x] **Dashboard**: Bảng điều khiển tổng quan số liệu (`/admin`).
  - [x] **Categories**: Quản lý danh mục lồng nhau cha - con dạng cây (`/admin/categories`).
  - [x] **Attributes**: Quản lý thuộc tính EAV và bảng màu, chips giá trị (`/admin/attributes`).
  - [x] **Products**: Danh sách sản phẩm, lọc theo danh mục, trạng thái SKU (`/admin/products`).
  - [x] **Product Form**: Trình tạo sản phẩm kèm EAV specs JSON và ma trận biến thể SKU (`/admin/products/new`).
  - [x] **Media Library**: Tải lên hình ảnh sản phẩm & quản lý kho tệp tin (`/admin/media`).
- [x] **Storefront, Cart & Checkout Flow**:
  - [x] **Task ID 5: Storefront UI: Collection/Category Page**: Layout Grid, Sidebar Filter, Sort ( `/collections/[slug]` )
  - [x] **Storefront Homepage**: Header đa tenant, banner, danh mục nhanh, grid sản phẩm nổi bật (`/`).
  - [x] **Product Detail Page (PDP)**: Xem chi tiết sản phẩm, chọn biến thể đa thuộc tính EAV, thư viện ảnh (`/products/[identifier]`).
  - [x] **Cart Drawer & Cart Page**: Giỏ hàng trượt và trang giỏ hàng toàn màn hình (`/cart`).
  - [x] **Checkout & Order Success**: Điền thông tin giao hàng, chọn COD / Chuyển khoản, tạo đơn an toàn (`/checkout`, `/checkout/success`).
  - [x] **Task ID 8: Checkout Discount Input**: Bổ sung Input nhập Mã giảm giá (Discount code), validate và mock logic tính lại giá (`Total = Subtotal - Discount + Ship`), CSS biến `--tenant-primary`.
- [x] **Super Admin Platform Portal**:
  - [x] **Platform Dashboard**: Giám sát KPI tenants, users, subscriptions và gói cước SaaS (`/superadmin`).
  - [x] **Tenants Management**: Danh sách stores, tìm kiếm, lọc trạng thái, tạm khóa/mở khóa và gán gói cước SaaS (`/superadmin/tenants`).
  - [x] **SaaS Plans Management**: CRUD gói cước, cấu hình hạn mức sản phẩm, dung lượng lưu trữ và tính năng (`/superadmin/plans`).
  - [x] **Users & Roles**: Danh sách người dùng hệ thống, phân quyền Super Admin và xem danh sách stores (`/superadmin/users`).
- [x] **Phase 7: Order Management Portal**:
  - [x] **Admin**: Quản lý danh sách đơn hàng (`/admin/orders`), lọc theo trạng thái (`open`, `confirmed`, `completed`, `cancelled`), xem chi tiết người nhận & snapshot sản phẩm, duyệt đơn và hủy đơn tự động hoàn kho.
  - [x] **Task ID 10**: Vận chuyển (Fulfillments): UI danh sách kiện hàng (`/admin/shipments`), mock tính năng tách kiện (split), in vận đơn và theo dõi hành trình (timeline tracking).
- [x] **Phase 8: Advanced Promotion Engine & CRM**:
  - [x] **Task 9**: Code UI Admin Khuyến mãi (Quản lý mã giảm giá, CRUD Modal).
  - [x] **Task 14**: CRM API: Loyalty points & Customer Segmentation Model.
- [x] **Phase 5: Multi-Location Inventory View**:
  - [x] **Admin**: Quản lý đa kho hàng (Locations), Theo dõi tồn kho (`on_hand`, `committed`, `available`, `incoming`), Phiếu điều chuyển hàng nội bộ (`StockTransfer`).
