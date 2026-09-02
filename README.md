# DATN - E-Commerce Multi-Tenant Frontend (Next.js View Layer)

Dự án Frontend Next.js đóng vai trò **Tầng View (View Layer)** trong kiến trúc **MVC** của hệ thống E-Commerce Multi-Tenant:
- **Tenant Storefront View**: Giao diện mua sắm dành cho khách hàng của từng tenant (xem catalog, giỏ hàng, đặt hàng).
- **Tenant Merchant Admin View**: Giao diện bảng điều khiển dành cho chủ shop / người quản lý tenant (quản lý sản phẩm, tồn kho, đơn hàng).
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
   │   │  - Quản trị sản phẩm, kho   │         │  - Xem sản phẩm, danh mục   │ │
   │   │  - Xử lý đơn hàng, cài đặt  │         │  - Giỏ hàng & thanh toán    │ │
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
- **UI & Styling**: React 19, Tailwind CSS v4, Lucide React (Icons)
- **State Management**: Zustand (Quản lý trạng thái View: Giỏ hàng, Auth Session)
- **API Client**: Axios (Tự động truyền `Host` header định danh tenant và Sanctum Bearer Token)
- **Notification & Utils**: `sonner` (Toasts), `clsx`, `tailwind-merge`

---

## 3. Cấu Trúc Thư Mục Tầng View (View Project Structure)

```
frontend/
├── src/
│   ├── app/
│   │   ├── (admin)/            # View Group dành cho Tenant Merchant Admin
│   │   │   ├── products/       # View quản lý sản phẩm, biến thể
│   │   │   ├── orders/         # View quản lý đơn hàng
│   │   │   └── settings/       # View cài đặt cửa hàng
│   │   ├── (storefront)/       # View Group dành cho Khách hàng mua sắm
│   │   │   ├── products/       # View danh sách, chi tiết sản phẩm
│   │   │   ├── cart/           # View giỏ hàng
│   │   │   └── checkout/       # View thanh toán đơn hàng
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/             # UI Components tái sử dụng (Button, Modal, Card,...)
│   ├── lib/                    # Cấu hình Axios Client gọi Controller Backend
│   ├── stores/                 # Zustand Stores (cartStore, authStore)
│   ├── types/                  # TypeScript Types & Interfaces
│   └── middleware.ts           # Middleware phân giải Domain -> điều hướng đúng View
├── package.json
└── tsconfig.json
```

---

## 4. Lộ Trình Phát Triển Tầng View

- [x] **Phase 1: Foundation**: Cấu hình Next.js 16, TypeScript, Tailwind CSS v4, Zustand, Axios, Lucide React.
- [ ] **Phase 2: Subdomain Routing Middleware**:
  - [ ] Phân tích hostname từ request để nhận diện Storefront (`shop.localhost`) vs Tenant Admin (`admin.shop.localhost`).
  - [ ] Rewrite URL nội bộ đến route group tương ứng (`(storefront)` hoặc `(admin)`).
- [ ] **Phase 3: Merchant Onboarding & Auth View**:
  - [ ] Form đăng ký platform user & tạo store mới.
  - [ ] Form đăng nhập Tenant Merchant Admin.
- [ ] **Phase 4: Storefront & Admin Catalog View**:
  - [ ] Admin View: CRUD Danh mục, Sản phẩm đa biến thể (Size, Color, SKU, Giá).
  - [ ] Storefront View: Danh sách sản phẩm, bộ lọc EAV, trang chi tiết sản phẩm.
- [ ] **Phase 5: Cart & Checkout View**:
  - [ ] Drawer giỏ hàng với Zustand store.
  - [ ] Luồng thanh toán và xác nhận đơn hàng cho khách.
