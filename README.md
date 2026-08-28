# DATN - E-Commerce Multi-Tenant Frontend (Next.js)

Giao diện người dùng phục vụ nền tảng thương mại điện tử Multi-Tenant (mô hình SaaS tương tự Shopify), hỗ trợ định tuyến đa tên miền (Multi-Domain Routing) giữa **Admin Dashboard** (quản lý cửa hàng) và **Storefront** (khách mua hàng).

---

## 1. Vai Trò Trong Đồ Án (Role in Graduation Thesis)

- **Multi-Domain & Subdomain Routing**: Tự động nhận diện ngữ cảnh tenant qua URL (`abc.example.com`, `admin.abc.example.com` hoặc custom domain `abc-store.com`) thông qua Next.js Middleware.
- **Merchant Admin Portal**: Bảng điều khiển dành cho chủ cửa hàng để quản lý sản phẩm, biến thể, tồn kho, đơn hàng, cấu hình tên miền và giao diện cửa hàng.
- **Customer Storefront**: Giao diện bán hàng tốc độ cao sử dụng Server-Side Rendering (SSR) và Incremental Static Regeneration (ISR) giúp tối ưu SEO và trải nghiệm mua sắm.
- **Decoupled Architecture Client**: Kết nối với Laravel Backend thông qua RESTful API, tự động gắn kèm `Host` header theo từng tenant context.

---

## 2. Tech Stack Sử Dụng

- **Core Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **UI & Styling**: React 19, Tailwind CSS v4, Lucide React (Icons)
- **State Management**: Zustand (quản lý giỏ hàng, thông tin phiên mua sắm, client context)
- **API Client**: Axios (cấu hình interceptor tự động truyền Tenant Headers và Auth Tokens)
- **Utilities & UI Helpers**: `clsx`, `tailwind-merge`, `sonner` (Toast notification), Prettier

---

## 3. Cấu Trúc Dự Án (Project Structure)

```
frontend/
├── src/
│   ├── app/                   # Next.js App Router (Hỗ trợ subdomains qua middleware)
│   │   ├── (admin)/           # Giao diện quản trị cửa hàng
│   │   ├── (storefront)/      # Giao diện mua hàng cho khách
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/            # UI Components (Buttons, Modals, Forms, Cards)
│   ├── lib/                   # Axios client, helper utils (formatCurrency, cn)
│   ├── stores/                # Zustand stores (cartStore, tenantStore, authStore)
│   ├── types/                 # TypeScript interfaces (Product, Category, Order, Tenant)
│   └── middleware.ts          # Tenant Domain Resolver Middleware
├── package.json
└── tsconfig.json
```

---

## 4. Lộ Trình Phát Triển Ngắn Hạn (Short-Term Roadmap)

- [x] **Phase 1: Foundation**: Khởi tạo Next.js TypeScript, cài đặt Tailwind CSS, Axios, Zustand, Lucide React, Git repo.
- [ ] **Phase 2: Tenant Routing Simulation**:
  - [ ] Viết `middleware.ts` phân tích hostname (`abc.localhost` vs `xyz.localhost`).
  - [ ] Cấu hình Axios instance tự động gửi kèm Host / Tenant identification tới Backend.
- [ ] **Phase 3: Auth & Merchant Onboarding UI**:
  - [ ] Trang đăng ký tài khoản platform & form tạo Store mới.
  - [ ] Trang đăng nhập dành cho Merchant Admin.
- [ ] **Phase 4: Storefront & Admin Catalog UI**:
  - [ ] Admin UI: Quản lý danh mục, thêm/sửa sản phẩm đa biến thể (Size, Color, Giá, SKU).
  - [ ] Storefront UI: Danh sách sản phẩm, bộ lọc danh mục, trang chi tiết sản phẩm.
- [ ] **Phase 5: Cart & Checkout UI**:
  - [ ] Giỏ hàng (Drawer / Page) lưu trạng thái qua Zustand.
  - [ ] Trang Checkout và xác nhận đơn hàng.
