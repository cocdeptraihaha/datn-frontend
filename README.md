# DATN Frontend - Storefront, Merchant Admin và Super Admin

Frontend Next.js cho nền tảng thương mại điện tử đa tenant. Cùng một codebase phục vụ ba loại host:

- **Domain gốc**: marketing, đăng ký/đăng nhập merchant, tạo cửa hàng và Merchant Admin.
- **Platform domain**: đăng nhập và giao diện Super Admin.
- **Tenant subdomain**: storefront và luồng khách hàng (giỏ hàng, checkout, tài khoản).

## Công nghệ

- Next.js 16.3 (App Router, Turbopack)
- React 19.2
- TypeScript
- Tailwind CSS
- Puck Editor (`@puckeditor/core` 0.24) cho page builder
- Axios, Zustand, Radix UI/shadcn-style components, lucide-react, sonner, recharts
- Kiểm thử: Vitest + Testing Library, Playwright

## Mô hình host

| Host | Chức năng |
|---|---|
| `tenantify.id.vn` | Marketing, `/auth/*`, `/auth/create-store`, `/admin/*` |
| `platform.tenantify.id.vn` | `/auth/login` superadmin, `/superadmin/*` |
| `<shop>.tenantify.id.vn` | Storefront, `/cart`, `/checkout`, `/account`, sản phẩm, collection, trang nội dung |
| `localhost:3000` (mode Local) | Marketing, `/auth/*`, `/auth/create-store`, `/admin/*` |
| `platform.localhost:3000` (mode Local) | `/auth/login` superadmin, `/superadmin/*` |
| `<shop>.localhost:3000` (mode Local) | Storefront, `/cart`, `/checkout`, `/account`, sản phẩm, collection, trang nội dung |

Chế độ VPS gọi API qua `https://api.tenantify.id.vn/api`, không cần SSH tunnel 18000. Chế độ Local dùng backend `http://localhost:8000` với API `http://localhost:8000/api`, root `localhost` và platform `platform.localhost`.

Middleware tự redirect sai host:

- Tenant `/admin`, `/auth` → domain gốc.
- Tenant/root `/superadmin` → platform domain.
- Platform `/admin`, `/auth/register`, `/auth/create-store` → domain gốc.

## Cấu trúc route

```text
src/app/
├── (marketing)/                  # Landing page domain gốc
├── (app)/
│   ├── auth/                     # login, register, create-store
│   ├── admin/                    # Merchant Admin
│   │   ├── select-store/         # Chọn cửa hàng bằng card
│   │   ├── products/
│   │   ├── orders/
│   │   ├── categories/
│   │   ├── attributes/
│   │   ├── inventory/
│   │   ├── locations/
│   │   ├── customers/
│   │   ├── discounts/
│   │   ├── reviews/
│   │   ├── media/
│   │   ├── staff/
│   │   └── online-store/pages/
│   └── superadmin/               # Super Admin: tenants, plans, users, apps
└── (storefront)/[store]/         # Storefront theo host tenant
    ├── products, collections, cart, checkout, account
    ├── [slug]                    # about/contact
    └── policies/[slug]
```

## Tính năng chính

### Storefront

- Trang chủ và các trang nội dung render từ dữ liệu Puck đã publish.
- Danh mục, sản phẩm, biến thể, tìm kiếm, lọc/sắp xếp.
- Giỏ hàng guest theo session, checkout COD hoặc SePay QR, tra cứu đơn. Tùy chọn SePay xuất hiện sau khi chủ shop liên kết tài khoản qua Quản trị → Thanh toán và backend xác nhận tài khoản với Bank Hub sandbox.
- Tài khoản khách: đăng nhập **không mật khẩu** bằng OTP 6 số gửi tới email, dùng chung tài khoản central cho mọi shop nhưng phiên riêng theo từng shop; tài khoản tự tạo ở lần xác minh OTP đầu tiên; lịch sử đơn, địa chỉ giao hàng mặc định, hồ sơ; gửi đánh giá sản phẩm khi đã đăng nhập.
- Fallback khi trang chưa publish.

### Merchant Admin

- Dashboard doanh thu, đơn hàng, khách hàng, tồn kho.
- Quản lý sản phẩm/biến thể (tạo sản phẩm kèm chọn nhiều ảnh tải lên R2; trang sửa có gallery đặt ảnh chính/xóa ảnh), danh mục (ảnh cho danh mục gốc, hiển thị trong CategoryGrid), thuộc tính EAV, media (upload/sửa tên/xóa; ảnh lưu R2 và trả URL CDN).
- Duyệt đánh giá kèm ảnh khách gửi; xử lý RMA kèm ảnh minh chứng và hiển thị ảnh đổi trả trên chi tiết đơn.
- Đơn hàng, fulfillment, hóa đơn, khuyến mãi, đánh giá, khách hàng.
- Tồn kho, location, điều chuyển, hoàn trả.
- Nhân viên: mời qua email với 5 nhóm quyền cụ thể (đơn hàng, sản phẩm/catalog/media, tồn kho/kho, khách hàng/đánh giá chỉ xem, thiết kế trang); xem trạng thái lời mời, gửi lại/thu hồi, sửa quyền nhân viên đang hoạt động. Quyền hiệu lực do backend quyết định.
- Thiết kế trang Puck: autosave, xử lý xung đột version `409`, publish.
- Chọn cửa hàng: `/admin/select-store` hiển thị card theo store/role; header có link khi user thuộc nhiều cửa hàng.

### Super Admin

- Quản lý tenant, plan, subscription, user và app.
- Chạy riêng trên platform host.

## Cài đặt

Yêu cầu: Node.js 20+, backend Laravel chạy tại `http://localhost:8000`.

```bash
cd frontend
npm install
```

Tạo `.env.local` (mẫu ở `.env.example`). Mặc định domain thật, gọi API qua HTTPS và không dùng SSH tunnel 18000:

```dotenv
NEXT_PUBLIC_ROOT_DOMAIN=tenantify.id.vn
NEXT_PUBLIC_PLATFORM_DOMAIN=platform.tenantify.id.vn
NEXT_PUBLIC_API_BASE_URL=https://api.tenantify.id.vn/api
BACKEND_API_URL=https://api.tenantify.id.vn/api
```

Chế độ Local (backend chạy trên máy) dùng:

```dotenv
NEXT_PUBLIC_ROOT_DOMAIN=localhost
NEXT_PUBLIC_PLATFORM_DOMAIN=platform.localhost
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api
BACKEND_API_URL=http://localhost:8000/api
```

Ở Windows, `start-dev.bat` có bộ chọn Local/VPS: mode VPS ghi API HTTPS, root `tenantify.id.vn`, platform `platform.tenantify.id.vn` và chỉ chạy frontend; mode Local ghi API `http://localhost:8000/api`, root `localhost`, platform `platform.localhost` và chạy DB tunnel + backend + frontend. Đổi mode sẽ dừng và khởi động lại frontend để đọc env mới.

Chạy dev:

```bash
npm run dev
```

Mở:

- VPS/domain thật: merchant/admin `tenantify.id.vn` (dev local có thể dùng `localhost:3000` cho admin), superadmin `platform.tenantify.id.vn`, storefront `<shop>.tenantify.id.vn`
- Local: merchant/admin `http://localhost:3000`, superadmin `http://platform.localhost:3000`, storefront mẫu `http://lshop.localhost:3000`

## Scripts

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy Next dev server |
| `npm run build` | Build production |
| `npm run start` | Chạy bản production |
| `npm run lint` | ESLint |
| `npm run test` | Vitest |
| `npm run test:watch` | Vitest watch |
| `npm run test:e2e` | Playwright (API mock) |
| `npm run test:e2e:workflow` | Playwright full merchant → khách OTP → đơn hàng (backend + DB thật) |
| `npm run test:e2e:smoke` | Playwright smoke thật (Apache + SQLite demo cô lập): platform/root/tenant, support workspace, billing, suspension |
| `npm run test:e2e:real` | Playwright với backend thật |
| `npm run test:e2e:perf` | Đo Core Web Vitals trên storefront thật |
| `npm run measure:load <url> [runs] [selector]` | Đo chi tiết từng pha tải trang: TTFB, JS, paint, API, long tasks |
| `npm run bundle:report` | Báo cáo client JS từng route (raw + gzip) từ build trong `.next` |
| `npm run bundle:report:compare` | So sánh bundle hiện tại với snapshot `scripts/bundle-baseline.json` |

## API client và xác thực

- `src/lib/api.ts`:
  - Base URL lấy từ `NEXT_PUBLIC_API_BASE_URL` (fallback `http://localhost:8000/api`). Trên `platform.*.localhost` khi API base là loopback, hostname được đổi sang platform host để khớp host scope backend; với domain thật (`https://api.tenantify.id.vn/api`) URL giữ nguyên.
  - Gắn `Authorization: Bearer <token>` từ localStorage.
  - Gắn `X-Tenant-Id` cho request `/admin/*` để backend chọn đúng tenant; không gửi
    `X-Support-Session` hay mã phiên hỗ trợ sang origin khác (workspace hỗ trợ nằm trên platform origin).
  - 401 ở `/admin` sẽ xóa token và đưa về `/auth/login`; 423 `tenant_suspended` ở storefront phát
    sự kiện để hiển thị banner tạm dừng.
  - TanStack Query bọc toàn app qua `src/components/providers/QueryProvider.tsx`: `staleTime` 60 giây, không refetch khi focus, không retry lỗi 4xx, `gcTime` 5 phút.
  - Query/mutation dùng chung trong `src/lib/queries.ts`: `queryKeys`, các hook đọc (`useTenantInfoQuery`, `useCategoriesQuery`, `useProductsQuery`, `useProductQuery`, `useProductReviewsQuery`, `useCartQuery`, `useOrderQuery`, `useVnpayCallbackQuery`, `useAccessContextQuery`, `useAuthMeQuery`, `useAdminListQuery` + `adminRows`, `useSuperadminListQuery`), mutation cart/checkout (ghi snapshot cart vào cache để header/drawer/trang cart đồng bộ), helper invalidate (`useAdminInvalidate`, `useSuperadminInvalidate`).
  - `useAccessToken` (`src/lib/useAccessToken.ts`) đọc token qua `useSyncExternalStore`, dùng để gate query subscription/create-store mà không setState trong effect.
  - Đã migrate: toàn bộ storefront (chrome/header/search/grids/reviews/collections/product detail/cart/checkout/success/vnpay-return/`CustomerAuthProvider`), toàn bộ trang dữ liệu admin (dashboard, products list, categories, attributes, media, staff, orders list/detail (kèm trạng thái thanh toán & giao hàng), inventory, reviews, discounts, customers, online-store pages list), superadmin (dashboard/plans/tenants/users), subscription, create-store gate, `useStoreStatus`, `AdminAccessProvider`, `SuperAdminHeader`.
  - Cố ý giữ fetch thủ công (form/imperative, cache không giúp hoặc dễ đè dữ liệu đang nhập): `admin/products/new`, `admin/products/[identifier]` (khởi tạo form), `PageEditor` + site-pages save/publish service, `mediaField.fetchList` của Puck, mutation đăng nhập/tạo store/submit checkout.
- `src/lib/customerApi.ts`: client riêng cho khách hàng storefront; token lưu `sessionStorage` theo hostname (`customer_token:<host>`), không dùng `localStorage`, không gắn token merchant.
- `CustomerAuthProvider` bọc toàn bộ route storefront, tách biệt hoàn toàn với trạng thái đăng nhập merchant. Đăng nhập là popup OTP email dùng chung (`CustomerLoginProvider` + `CustomerLoginDialog`): bấm "Đăng nhập" trên header hoặc nút đăng nhập khi gửi đánh giá; nhập email → nhận mã 6 số → xác minh. Không còn trang `/account/login`, `/account/register`, `/account/forgot-password`, `/account/reset-password`; `/account` khi chưa đăng nhập hiện nút mở popup. Lỗi định dạng email hiện dưới ô nhập; lỗi API hiện dưới ô hoặc toast.
- Không còn SSO root host hay handoff code: tenant tự xác thực OTP và nhận token riêng, không gọi API/trang nào trên domain gốc.
- Merchant quên/đặt lại mật khẩu tại `/auth/forgot-password`, `/auth/reset-password`; liên kết trong email trỏ về các trang này (`FRONTEND_URL` backend).
- Nhận lời mời staff tại `/auth/accept-invitation`: tài khoản mới tự đặt mật khẩu và được xác minh email; tài khoản merchant đã có đăng nhập bằng mật khẩu hiện tại. Nhận xong app lưu token + tenant và mở `/admin` của shop được mời.
- `AdminAccessProvider` gọi `GET /api/admin/access-context` để lấy role, permissions, store hiện tại và danh sách store.
- Superadmin dùng token lưu trên platform origin; merchant dùng token trên root origin. Token không chia sẻ giữa các origin.

## Puck Page Builder

Trang editor (`/admin/online-store/pages/[slug]`) được lazy-load qua `PageEditorLoader` (`next/dynamic`, `ssr: false`) nên bundle Puck chỉ tải khi vào trình soạn thảo. Dashboard `/admin` lazy-load `DashboardCharts` để recharts tách khỏi JS first-load.

- Config/component dùng chung: `src/page-builder/config/puck.config.tsx`.
- Block: Hero, Rich Text, Image, Product Grid, Category Grid, Benefits.
- Editor: `/admin/online-store/pages`, `/admin/online-store/pages/[slug]`.
- Autosave debounce, `expected_version`, dừng khi `409`, publish thủ công.
- Public renderer chỉ nhận `published_data`; ảnh dùng media URL do backend resolve.
- Editor/Puck CSS chỉ nằm trong chunk admin, không tải trên storefront.

## Kiểm thử

```bash
cd frontend
npx tsc --noEmit
npm run test
npm run build
npm run test:e2e
```

Backend thật:

```bash
E2E_REAL_TOKEN=<owner-token> \
E2E_REAL_CENTRAL_URL=http://localhost:3000 \
E2E_REAL_STORE_URL=http://lshop.localhost:3000 \
npm run test:e2e:real
```

Full workflow (merchant tạo shop → khách đăng nhập OTP → đặt hàng):

```bash
npm run test:e2e:workflow
```

Config này tự chạy backend với `CUSTOMER_OTP_LOG=true` và `MAIL_MAILER=log`; test đọc mã OTP từ `backend/storage/logs/laravel.log` nên không cần hộp thư thật. Không bật `CUSTOMER_OTP_LOG` ngoài môi trường test.

Đo hiệu năng storefront:

```bash
E2E_PERF=1 \
E2E_REAL_STORE_URL=http://lshop.localhost:3000 \
npm run test:e2e:perf
```

Selenium E2E (checkout COD thật trên tenant `lshop`, cần backend + frontend đang chạy):

```bash
cd selenium
python -m venv .venv
.venv/Scripts/activate
pip install -r requirements.txt
python -m pytest -v
```

Chi tiết biến môi trường trong `selenium/README.md`. Test tạo đơn thật và trừ tồn kho 1 mỗi lần chạy.

## Cấu trúc thư mục

```text
src/
├── app/                      # App Router route groups
├── components/
│   ├── admin/                # Admin layout, provider, header, sidebar, gate
│   ├── storefront/           # Header, cart drawer, product card, reviews
│   ├── superadmin/           # Super Admin layout/header/sidebar
│   ├── auth/                 # Auth UI
│   └── ui/                   # UI primitives
├── lib/                      # API client, hooks, utils
└── page-builder/
    ├── config/               # Puck config
    ├── components/           # Puck blocks
    ├── editor/               # Admin editor + autosave
    ├── renderer/             # Public renderer
    └── services/             # Site page API client

e2e/                          # Playwright specs
selenium/                     # Selenium E2E (Python, checkout thật)
```

