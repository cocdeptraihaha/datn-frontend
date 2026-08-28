# DATN - E-Commerce Multi-Tenant Frontend (Next.js)

Giao diện người dùng cho nền tảng thương mại điện tử Multi-Tenant (mô hình SaaS tương tự Shopify), hỗ trợ định tuyến đa tên miền (Multi-Domain Routing) giữa **Admin Dashboard** (quản lý cửa hàng) và **Storefront** (khách mua hàng).

---

## 1. Sơ Đồ Kiến Trúc Phía Client (Client Architecture)

```
                            Request từ Trình Duyệt
                                      │
                                      ▼
                        ┌───────────────────────────┐
                        │   Next.js Middleware      │
                        │  (Phân giải Host Header)  │
                        └─────────────┬─────────────┘
                                      │
               ┌──────────────────────┴──────────────────────┐
               ▼                                             ▼
┌─────────────────────────────┐               ┌─────────────────────────────┐
│    admin.shop.example.com   │               │       shop.example.com      │
│   (Merchant Admin Portal)   │               │    (Customer Storefront)    │
│  - Quản lý Sản phẩm/Biến thể│               │  - Xem Catalog/Danh mục     │
│  - Quản lý Tồn kho & Đơn hàng│              │  - Giỏ hàng & Đặt hàng      │
│  - Cài đặt Cửa hàng / Domain│               │  - Thanh toán Checkout      │
└──────────────┬──────────────┘               └──────────────┬──────────────┘
               │                                             │
               └──────────────────────┬──────────────────────┘
                                      │
                                      ▼
                        ┌───────────────────────────┐
                        │    Axios API Client       │
                        │ (Gửi kèm Host & Auth JWT) │
                        └─────────────┬─────────────┘
                                      │ REST API
                                      ▼
                        ┌───────────────────────────┐
                        │  Laravel Modular Monolith │
                        └───────────────────────────┘
```

---

## 2. Tech Stack Sử Dụng

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **UI & Styling**: React 19, Tailwind CSS v4, Lucide React (Icons)
- **State Management**: Zustand (Giỏ hàng, Session, Client context)
- **API Client**: Axios (Cấu hình tự động truyền `Host` header và JWT Token)
- **Notification & Utils**: `sonner` (Toasts), `clsx`, `tailwind-merge`

---

## 3. Cấu Trúc Thư Mục Dự Án (Project Structure)

```
frontend/
├── src/
│   ├── app/
│   │   ├── (admin)/            # Route group cho Admin Dashboard
│   │   │   ├── products/
│   │   │   ├── orders/
│   │   │   └── settings/
│   │   ├── (storefront)/       # Route group cho Khách mua hàng
│   │   │   ├── products/
│   │   │   ├── cart/
│   │   │   └── checkout/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/             # Reusable UI Components
│   ├── lib/                    # Axios instance, formatting helpers
│   ├── stores/                 # Zustand state stores (cartStore, authStore)
│   ├── types/                  # TypeScript interfaces
│   └── middleware.ts           # Multi-Domain / Subdomain Router
├── package.json
└── tsconfig.json
```

---

## 4. Lộ Trình Phát Triển Ngắn Hạn

- [x] **Phase 1: Foundation**: Thiết lập Next.js 16, TypeScript, Tailwind CSS v4, Zustand, Axios, Lucide React.
- [ ] **Phase 2: Subdomain Routing Middleware**:
  - [ ] Nhận diện `abc.localhost` (Storefront) vs `admin.abc.localhost` (Admin).
  - [ ] Rewrite URL nội bộ đến route group tương ứng.
- [ ] **Phase 3: Merchant Onboarding & Auth UI**:
  - [ ] Form đăng ký platform user và tạo store mới.
  - [ ] Form đăng nhập Merchant Admin.
- [ ] **Phase 4: Storefront & Admin Catalog UI**:
  - [ ] Admin: CRUD Danh mục, Sản phẩm đa biến thể (Size, Color, SKU, Giá).
  - [ ] Storefront: Danh sách sản phẩm, bộ lọc, chi tiết sản phẩm.
- [ ] **Phase 5: Cart & Checkout UI**:
  - [ ] Drawer giỏ hàng với Zustand store.
  - [ ] Luồng thanh toán và trang kết quả đơn hàng.
