# DATN Frontend — Storefront, Merchant Admin và Super Admin

Frontend Next.js cho nền tảng thương mại điện tử đa tenant. Cùng một codebase phục vụ ba loại host:

- **Domain gốc**: marketing, đăng ký/đăng nhập merchant, tạo cửa hàng và Merchant Admin.
- **Platform domain**: đăng nhập và cổng Super Admin.
- **Tenant subdomain**: storefront và luồng khách hàng (giỏ hàng, checkout, tài khoản).

Liên kết: [Backend README](https://github.com/cocdeptraihaha/datn-backend) · `../docs/requirements/pham-vi.md` · [Kiến trúc frontend sau R12](docs/FRONTEND_ARCHITECTURE.md) · [Bảng chuyển Vitest sang `tests/`](docs/R12_G7.md) · [Hợp đồng Super Admin](docs/superadmin-contract.md) · [Kế hoạch refactor](docs/FRONTEND_REFACTOR_PLAN.md) · [Kế hoạch R12](docs/FRONTEND_SIMPLIFICATION_R12.md). Khi clone riêng repo này, xem [docs/AGENT_CONTEXT.md](docs/AGENT_CONTEXT.md); các đường dẫn `../docs/...` chỉ có trong workspace DATN.

## Công nghệ

- Next.js **16.3.3** (App Router, Turbopack); Next.js yêu cầu **Node.js >=20.9.0** (CI dùng Node 24).
- React **19.2.8** và React DOM **19.2.8**; TypeScript 5; Tailwind CSS 4 (`@tailwindcss/postcss`).
- Puck Editor `@puckeditor/core` `^0.24.0` cho page builder.
- Axios, TanStack Query v5, React Hook Form + Zod 4, Radix UI/shadcn-style components, lucide-react, sonner, recharts.
- ESLint 9 + `eslint-config-next` 16.3.3; kiểm thử Vitest `^3.2.7` + Testing Library + jsdom, Playwright `^1.65.0`; bundle/measure bằng script Node trong `scripts/`.

## Mô hình host và cổng

| Vai trò | Local (frontend `:3000`, backend `:8000`) | Domain thật |
|---|---|---|
| Merchant/admin, marketing, `/auth/*`, `/auth/create-store`, `/admin/*` | `http://localhost:3000` → API `http://localhost:8000/api` | `https://tenantify.id.vn` → API `https://api.tenantify.id.vn/api` |
| Super Admin: `/auth/login`, `/superadmin/*` | `http://platform.localhost:3000` → API `http://platform.localhost:8000/api` (đổi hostname loopback sang platform host) | `https://platform.tenantify.id.vn` → API `https://api.tenantify.id.vn/api` |
| Storefront, `/cart`, `/checkout`, `/account`, sản phẩm, collection, trang nội dung | `http://bep-nha.localhost:3000`, `http://goc-so.localhost:3000` (hoặc `<shop>.localhost:3000`) → API `http://localhost:8000/api` kèm `X-Tenant-Host` | `https://<shop>.tenantify.id.vn` → API `https://api.tenantify.id.vn/api` kèm `X-Tenant-Host` |

- Ở Local, backend phải chạy tại `http://localhost:8000` (root `localhost`, platform `platform.localhost`, tenant hostname `<shop>.localhost`). Host `platform.localhost` và `*.localhost` cần phân giải về loopback trên máy; Chrome/Edge/Firefox hiện đại tự phân giải `*.localhost`, nếu không hãy thêm vào file `hosts`.
- Middleware `src/middleware.ts`:
  - Platform host: cho phép `/superadmin` và `/auth/login`; `/admin` hoặc `/auth` khác chuyển về domain gốc; đường dẫn khác chuyển về `/superadmin`.
  - Root host: `/superadmin` chuyển sang platform domain; còn lại cho qua.
  - Tenant host: `/superadmin` chuyển sang platform domain; `/admin` hoặc `/auth` chuyển về domain gốc; còn lại rewrite nội bộ sang `/[store]...`.
- Chế độ VPS/domain thật gọi API qua `https://api.tenantify.id.vn/api`, không cần SSH tunnel 18000. Chế độ Local dùng API `http://localhost:8000/api`, root `localhost`, platform `platform.localhost`.

## Cấu trúc route

```text
src/app/
├── (marketing)/                  # Landing page domain gốc
├── (app)/
│   ├── auth/                     # login, register, forgot/reset-password, accept-invitation, create-store
│   ├── onboarding/               # Điều hướng theo trạng thái tài khoản/cửa hàng
│   ├── subscription/             # Chọn dùng thử/gói cước
│   ├── admin/                    # Merchant Admin
│   │   ├── select-store/ stores/ products/ orders/
│   │   ├── categories/ attributes/ variant-attributes/
│   │   ├── inventory/ locations/ media/
│   │   ├── customers/ discounts/ reviews/ staff/
│   │   ├── subscription/ notifications/ announcements/ support-tickets/ apps/
│   │   ├── payments/             # Tổng quan, cod, reconciliations, refunds, report
│   │   └── online-store/         # Danh sách trang và trình dựng Puck
│   └── superadmin/               # Super Admin: dashboard, tenants, users, roles, plans,
│                                  # subscriptions, invoices, transactions, payments, domains,
│                                  # templates, components, support-access, support-tickets,
│                                  # announcements, audit-logs, security, system-health,
│                                  # resource-usage, feature-flags, analytics, settings, backups, coupons, apps
└── (storefront)/[store]/         # Storefront theo host tenant
    ├── products/ collections/ cart/ checkout/{payment,success,vnpay-return}/
    ├── account/
    ├── [slug]/                   # Nội dung Puck (about/contact...)
    └── policies/[slug]/
```

## Chạy local

Yêu cầu: **Node.js >=20.9.0**, backend Laravel chạy tại `http://localhost:8000` (xem [Backend README](https://github.com/cocdeptraihaha/datn-backend) cho PostgreSQL + pgvector, tenant pool và `demo:seed`).

```bash
cd frontend
npm ci          # hoặc npm install; CI dùng npm ci
```

Tạo `.env.local` (mẫu ở `.env.example`). `.env.example` mặc định trỏ domain thật/HTTPS; với Local hãy dùng:

```dotenv
NEXT_PUBLIC_ROOT_DOMAIN=localhost
NEXT_PUBLIC_PLATFORM_DOMAIN=platform.localhost
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api
BACKEND_API_URL=http://localhost:8000/api
NEXT_PUBLIC_PROVINCES_API_BASE=https://provinces.open-api.vn/api/v2
```

`BACKEND_API_URL` phải là URL tuyệt đối và được dùng cho SSR (site pages/storefront theme); `NEXT_PUBLIC_API_BASE_URL` dùng cho browser. Với domain thật, dùng `https://api.tenantify.id.vn/api` cho cả hai và root/platform theo `.env.example`. Trong workspace DATN, `start-dev.bat` ở thư mục gốc (không nằm trong repo frontend) có bộ chọn Local/VPS: mode VPS ghi API HTTPS, root `tenantify.id.vn`, platform `platform.tenantify.id.vn` và chỉ chạy frontend; mode Local ghi API `http://localhost:8000/api`, root `localhost`, platform `platform.localhost` và chạy DB tunnel + backend + frontend.

Chạy dev và mở:

```bash
npm run dev
```

- Local: merchant/admin `http://localhost:3000`, superadmin `http://platform.localhost:3000`, storefront `http://bep-nha.localhost:3000` và `http://goc-so.localhost:3000` (hoặc `http://<shop>.localhost:3000`).
- Domain thật: merchant/admin `https://tenantify.id.vn`, superadmin `https://platform.tenantify.id.vn`, storefront `https://<shop>.tenantify.id.vn`.

### Demo hai cửa hàng và COD

Backend cung cấp bộ demo cô lập hai cửa hàng **Bếp Nhà** (`bep-nha.localhost`) và **Góc Số** (`goc-so.localhost`) qua `php artisan demo:seed` (SQLite tạm, không đụng DB PostgreSQL đang cấu hình; chi tiết và ma trận đăng nhập ở [backend/docs/demo-data.md](https://github.com/cocdeptraihaha/datn-backend/blob/main/docs/demo-data.md)). Mở hai storefront ở hai origin khác nhau để thấy catalog, giỏ, đơn và phiên khách tách biệt theo tenant; merchant chỉ thấy đơn/catalog trong tenant đang chọn qua `X-Tenant-Id`.

Checkout COD là luồng độc lập: khách guest hoặc customer thêm SKU vào giỏ, đặt hàng COD, API trả mã đơn sau khi ghi đơn; merchant xem đơn, cập nhật trạng thái và ghi nhận COD khách trả/shop thực nhận theo quyền. SePay QR (`banking`) chỉ hiện khi chủ shop liên kết tài khoản Bank Hub sandbox; `/checkout/vnpay-return` chỉ phục vụ đơn VNPay cũ, không tạo đơn VNPay mới. Không dùng credential thật; bộ demo không gọi mạng/SMTP/payment provider.

## Scripts

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy Next dev server |
| `npm run build` | Build production |
| `npm run start` | Chạy bản production |
| `npm run lint` | ESLint |
| `npm run test` | Vitest (`vitest run`) |
| `npm run test:watch` | Vitest watch |
| `npm run test:e2e` | Playwright mock: cross-role, admin review, journey mock, QR, subscription invoice và host guard |
| `npm run test:e2e:journey` | Playwright journey thật cô lập (Apache + SQLite tạm): `datn-journey.real.spec.ts` và `guest-cod.real.spec.ts` |
| `npm run test:e2e:smoke` | Playwright smoke thật (Apache + SQLite demo cô lập): platform/root/tenant, support workspace, billing, suspension |
| `npm run test:e2e:puck` | Playwright Puck thật cô lập: bố cục sản phẩm, trang tùy biến, trang mẫu và xuất bản trang about |
| `npm run test:e2e:perf` | Đo Core Web Vitals trên storefront thật |
| `npm run measure:load <url> [runs] [selector]` | Đo chi tiết từng pha tải trang: TTFB, JS, paint, API, long tasks |
| `npm run bundle:report` | Báo cáo client JS từng route (raw + gzip) từ build trong `.next` |
| `npm run bundle:report:compare` | So sánh bundle hiện tại với snapshot `scripts/bundle-baseline.json` |

## Tính năng chính

### Storefront

- Trang chủ và các trang nội dung render từ dữ liệu Puck đã publish; fallback khi trang chưa publish.
- Danh mục, sản phẩm, biến thể, tìm kiếm (kể cả hybrid search khi backend bật), lọc/sắp xếp.
- Giỏ hàng guest theo session, checkout COD hoặc SePay QR, tra cứu đơn. Tùy chọn SePay xuất hiện sau khi chủ shop liên kết tài khoản qua Quản trị → Thanh toán và backend xác nhận tài khoản với Bank Hub sandbox.
- Tài khoản khách: đăng nhập **không mật khẩu** bằng OTP 6 số gửi tới email, dùng chung tài khoản central cho mọi shop nhưng phiên riêng theo từng shop; tài khoản tự tạo ở lần xác minh OTP đầu tiên; lịch sử đơn, địa chỉ giao hàng mặc định, hồ sơ; gửi đánh giá sản phẩm khi đã đăng nhập; receipt và payment notices.

### Merchant Admin

- Dashboard doanh thu, đơn hàng, khách hàng, tồn kho; chọn cửa hàng `/admin/select-store` theo card store/role (header có link khi user thuộc nhiều cửa hàng). Quyền hiệu lực do backend quyết định.
- Quản lý sản phẩm/biến thể (tạo sản phẩm kèm chọn nhiều ảnh tải lên R2; trang sửa có gallery đặt ảnh chính/xóa ảnh), danh mục (ảnh cho danh mục gốc, hiển thị trong CategoryGrid), thuộc tính EAV, media (upload/sửa tên/xóa; ảnh lưu R2 và trả URL CDN).
- Đơn hàng, COD (khách trả/shop nhận), đối soát thanh toán, hoàn tiền, fulfillment, hóa đơn, khuyến mãi, khách hàng, đánh giá kèm ảnh, RMA kèm ảnh minh chứng.
- Tồn kho, location, điều chuyển, hoàn trả.
- Nhân viên: mời qua email với 5 nhóm quyền cụ thể (đơn hàng, sản phẩm/catalog/media, tồn kho/kho, khách hàng/đánh giá chỉ xem, thiết kế trang); xem trạng thái lời mời, gửi lại/thu hồi, sửa quyền nhân viên đang hoạt động.
- Thiết kế trang Puck: autosave, xử lý xung đột version `409`, publish; báo cáo thanh toán, thông báo, support ticket, gói cước và cài đặt ứng dụng.

### Super Admin

- Cổng Next.js duy nhất trên platform host (backend đã gỡ Filament): dashboard, tenant/domain, user/RBAC/security, plans/subscriptions/invoices/transactions/coupons, thanh toán SaaS sandbox, template/component Puck, giám sát thanh toán tenant, support ticket, announcements, audit log, settings, system health, resource usage, feature flags, analytics, backups, support access/impersonation.

## API client, dữ liệu và xác thực

- `src/lib/api.ts`:
  - Base URL lấy từ `NEXT_PUBLIC_API_BASE_URL` (fallback `http://localhost:8000/api`). Trên `platform.*.localhost` khi API base là loopback, hostname được đổi sang platform host để khớp host scope backend; với domain thật (`https://api.tenantify.id.vn/api`) URL giữ nguyên.
  - Gắn `Authorization: Bearer <token>` từ localStorage (không gửi token merchant ở mutation `/checkout` của khách); gắn `X-Tenant-Host` theo hostname trên storefront; gắn `X-Tenant-Id` cho request `/admin/*` để backend chọn đúng tenant; gắn `X-Cart-Session`. Không gửi `X-Support-Session` hay mã phiên hỗ trợ sang origin khác (workspace hỗ trợ nằm trên platform origin).
  - 401 ở trang `/admin` hoặc `/superadmin` sẽ xóa token và đưa về `/auth/login`; 423 `tenant_suspended` ở storefront phát sự kiện để hiển thị banner tạm dừng.
  - TanStack Query bọc toàn app qua `src/components/providers/QueryProvider.tsx`: `staleTime` 60 giây, không refetch khi focus, không retry lỗi 4xx, `gcTime` 5 phút. `useAccessToken` (`src/lib/useAccessToken.ts`) đọc token qua `useSyncExternalStore`.
  - Query key/helper kết quả tách module độc lập: `src/lib/query-keys.ts` (`queryKeys`, `cartSessionKey`), `src/lib/query-results.ts` (`adminRows`, `adminPageInfo`). Hook dữ liệu theo miền ở `src/features/*/queries.ts` (admin, address, cart, catalog, checkout, customer-orders); `useAdminListQuery`/`useAdminPrefetch`/query options ở `src/features/admin/queries.ts` (nơi cần `AdminAccessProvider`); `useAdminInvalidate` ở `src/lib/admin-queries.ts`, `useAuthMeQuery` ở `src/lib/auth-queries.ts`, `useSuperadminListQuery` ở `src/lib/superadmin-queries.ts`. `src/lib/queries.ts` cũ đã được thay bằng các module này; không thêm import component/provider vào module key/result dùng chung.
  - Cố ý giữ fetch thủ công (form/imperative, cache không giúp hoặc dễ đè dữ liệu đang nhập): `admin/products/new`, `admin/products/[identifier]` (khởi tạo form), `PageEditor` + site-pages save/publish service, `mediaField.fetchList` của Puck, mutation đăng nhập/tạo store/submit checkout.
- `src/lib/customerApi.ts`: client riêng cho khách hàng storefront; token lưu `sessionStorage` theo hostname (`customer_token:<host>`), không dùng `localStorage`, không gắn token merchant.
- `CustomerAuthProvider` bọc toàn bộ route storefront, tách biệt hoàn toàn với trạng thái đăng nhập merchant. Đăng nhập là popup OTP email dùng chung (`CustomerLoginProvider` + `CustomerLoginDialog`): bấm "Đăng nhập" trên header hoặc nút đăng nhập khi gửi đánh giá; nhập email → nhận mã 6 số → xác minh. Không còn trang `/account/login`, `/account/register`, `/account/forgot-password`, `/account/reset-password`; `/account` khi chưa đăng nhập hiện nút mở popup. Lỗi định dạng email hiện dưới ô nhập; lỗi API hiện dưới ô hoặc toast.
- Không còn SSO root host hay handoff code: tenant tự xác thực OTP và nhận token riêng, không gọi API/trang nào trên domain gốc.
- Merchant quên/đặt lại mật khẩu tại `/auth/forgot-password`, `/auth/reset-password`; liên kết trong email trỏ về các trang này (`FRONTEND_URL` backend).
- Nhận lời mời staff tại `/auth/accept-invitation`: tài khoản mới tự đặt mật khẩu và được xác minh email; tài khoản merchant đã có đăng nhập bằng mật khẩu hiện tại. Nhận xong app lưu token + tenant và mở `/admin` của shop được mời.
- `AdminAccessProvider` gọi `GET /api/admin/access-context` để lấy role, permissions, store hiện tại và danh sách store.
- Superadmin dùng token lưu trên platform origin; merchant dùng token trên root origin. Token không chia sẻ giữa các origin.

## Puck Page Builder

Trang editor (`/admin/online-store/pages/[slug]`) được lazy-load qua `PageEditorLoader` (`next/dynamic`, `ssr: false`) nên bundle Puck chỉ tải khi vào trình soạn thảo. Dashboard `/admin` lazy-load `DashboardCharts` trong `features/admin/dashboard/DashboardPageContent.tsx` để recharts tách khỏi JS first-load.

- Config/component dùng chung: `src/page-builder/config/puck.config.tsx`.
- Nhóm block hiện có: **Lưới bố cục** (`GridSection`), **Banner** (`HeroSection`, `PromoBanner`, `CampaignBanner`), **Nội dung** (`RichTextSection`, `ImageSection`, `ImageGallery`), **Sản phẩm & danh mục** (`ProductGrid`, `CategoryGrid`, `ProductSearch`), **Bố cục sản phẩm** (`ProductGallery`, `ProductHeading`, `ProductPrice`, `ProductVariants`, `ProductPurchase`, `ProductDescription`, `ProductSpecs`, `ProductReviews`, `ProductRelated`, `CollectionListing`), **Khối bổ trợ** (`BenefitsSection`, `IconCard`, `FaqSection`) và **Nội dung mở rộng** trong `src/page-builder/extra/`.
- Editor: `/admin/online-store/pages`, `/admin/online-store/pages/[slug]`.
- Autosave debounce, `expected_version`, dừng khi `409`, publish thủ công.
- Public renderer chỉ nhận `published_data`; ảnh dùng media URL do backend resolve.
- Editor/Puck CSS chỉ nằm trong chunk admin, không tải trên storefront.

## Kiến trúc và quy ước refactor

- Hướng phụ thuộc: `app → features → components dùng chung / hooks → lib`. `components/ui`, `components/form` và `lib` dùng chung không import feature, router hay API nghiệp vụ. `page.tsx` là điểm vào mỏng theo route; UI/trạng thái/hook theo miền nằm trong `src/features/<miền>/`. Code đặc thù một trang có thể đặt cạnh route trong thư mục riêng (ví dụ `admin/online-store/pages/`, `subscription/`, `select-store/StoreCard.tsx`).
- Form dùng chung: `components/form/Field.tsx` (label, dấu bắt buộc, hint, lỗi `role="alert"`), `FormInput.tsx`, `FormTextarea.tsx` và `FormFieldError.tsx`. `FormInput`/`FormTextarea` nhận `registration` đã có kiểu từ React Hook Form, giữ `ref`/`name`/`onChange`/`onBlur`, dùng ID truyền tường minh hoặc ID sinh ổn định, chỉ đặt `aria-invalid` khi có lỗi và nối `aria-describedby` cho hint/lỗi. `components/ui/input.tsx` và `textarea.tsx` có variant tương thích; mặc định của các nơi khác giữ nguyên. `FormFieldError` vẫn import được qua đường cũ `@/components/admin/FormFieldError`.
- Sản phẩm là ví dụ dùng chung giữa tạo và sửa: `features/admin/products/ProductCoreFields.tsx`, `ProductVariantsSection.tsx`, `ProductVariantRow.tsx`, `ProductSpecsSection.tsx`, `ProductImagesField.tsx`, `ProductFormActions.tsx`, `ProductPageHeader.tsx`, `product-submit.ts`, các hook `useProductForm`, `useNewProductImages`, `useEditProductData`, `useProductGallery`, `useCreateProductSubmit`, `useUpdateProductSubmit`; schema, payload và ánh xạ lỗi 422 ở `src/lib/product-form-schema.ts`.
- Debounce: một hook `src/hooks/use-debounced-value.ts` dùng chung cho `HeaderSearch` và `page-builder/components/ProductSearch` (có test riêng).
- Page Builder: editor chia thành `page-builder/editor/` (model `page-editor-model.ts`, hook `usePageEditor*`, panel `HistoryPanel`, `TemplatePanel`, `ThemeKitPanel`, `EditorNotices`, `EditorToolbar`, viewport...) và tải động qua `app/(app)/admin/online-store/pages/[slug]/PageEditorLoader.tsx`; `config/` và `extra/render.tsx` giữ cấu hình/renderer. Các block/field giữ nguyên tên, props và schema đã lưu.
- Thư mục hiện có: `src/features/**`, `src/hooks/`, `src/components/form/` và các module route-local như `admin/online-store/pages/*`, `subscription/*`, `PageEditorLoader.tsx`; xem mục 9 của [kế hoạch](docs/FRONTEND_REFACTOR_PLAN.md) để biết từng route đã tách gì và các module không có route.

### Thêm một trường vào form hiện có

1. Cập nhật schema/type ở `src/lib/*-schema.ts` (sản phẩm: `product-form-schema.ts`), giữ tên field API, thông báo tiếng Việt, chuyển chuỗi rỗng thành `null` bằng `nullableNumberInput` nếu là số và không đổi `0` thành rỗng; cập nhật mapper lỗi 422 nếu đường dẫn field mới.
2. Thêm field bằng `FormInput`/`FormTextarea` với `id` tường minh nếu selector/HTML ID đang được dùng, `registration={register("field", options)}`, `error={errors.field?.message}`; giữ `required`, `min`, `placeholder`, variant/class tương thích. Với dòng biến thể dùng `inputVariant="compact"` và index ổn định của `useFieldArray`. Không đăng ký hai lần, không dùng `any`, không chuyển sang `Controller` trừ khi control thật sự controlled.
3. Đặt UI dùng chung cho tạo và sửa trong component của `src/features/<miền>/`; giữ tải dữ liệu, reset và submit theo trang trong hook/page tương ứng. Khi cần context ở cây sâu dùng path có kiểu và subscribe theo trường.
4. Thêm/cập nhật test hành vi và đặc tả kế bên component/trang trong `tests/` (payload, lỗi 422, giữ giá trị, focus, đổi shop/phản hồi muộn), rồi cập nhật bảng phụ lục kế hoạch nếu route/module thay đổi.

### Thêm tính năng hoặc route mới

1. Tạo `src/app/.../page.tsx` mỏng làm điểm vào; giữ server component khi chỉ đọc dữ liệu server, thêm `"use client"` ở biên nhỏ khi cần state/event. Không thêm trang trung gian chỉ để bọc một wrapper.
2. Đặt logic/UI/hook/type theo miền trong `src/features/<miền>/`; nếu chỉ một trang dùng, có thể đặt cạnh route trong thư mục riêng. `components/ui`, `components/form` và `lib` dùng chung không import ngược feature/router.
3. Dùng `queryKeys`/helper kết quả chung; nếu thêm query key thì cập nhật `query-keys.ts` và giữ chuỗi key, `enabled`, stale time, retry, invalidation hiện có. API HTTP tiếp tục qua `src/lib/api.ts`, `customerApi.ts`, `superadmin/api.ts`; không đổi cấu trúc envelope nếu chưa đối chiếu backend.
4. Thêm test trong `tests/` và chạy các lệnh ở mục Kiểm thử; cập nhật `docs/FRONTEND_REFACTOR_PLAN.md` (quyết định route, module không route) và nếu đổi hợp đồng API/schema Puck thì xin duyệt riêng.

## Kiểm thử

```bash
cd frontend
npx tsc --noEmit
npm run test
npm run lint
npm run build
npm run test:e2e
```

Bộ kiểm thử mục tiêu (ví dụ, chạy từ `DATN/frontend`; không ghi kết quả trong tài liệu, để Codex/QA lưu bằng chứng):

```powershell
npm test -- "tests/pages/admin/products-new.page.test.tsx" "tests/pages/admin/products-detail.page.test.tsx" "tests/features/admin/products" "tests/components/form" "tests/lib/product-form-schema" "tests/lib/form-validation"
npm test -- "tests/features/admin/queries" "tests/features/catalog/queries" "tests/lib/query-keys" "tests/lib/query-results" "tests/lib/api" "tests/lib/customerApi"
npx tsc --noEmit
npm run lint
npm run build
npm run bundle:report:compare
git diff --check
git status -sb
```

Vitest chỉ chạy `tests/**/*.test.{ts,tsx}` theo `vitest.config.mts`. Nếu npm shim lỗi trên Windows, dùng `node node_modules/vitest/vitest.mjs run --configLoader runner <filter...>`. Không chạy build đồng thời với dev dùng chung `.next`.

Giả lập đầy đủ, không cần backend:

```powershell
npm run test:e2e
```

- Một lần chạy gồm 6 spec mock: `cross-role-checkout.spec.ts`, `admin-review.spec.ts`, `datn-journey.mock.spec.ts`, `qr-payment.mock.spec.ts`, `subscription-invoice.mock.spec.ts` và `host-guard.mock.spec.ts`.
- Các spec giả lập API trong trình duyệt. SSR trỏ `BACKEND_API_URL` tới mock host guard tại `http://127.0.0.1:18302/api` thay vì backend thật; host guard trả `204` cho host fixture (`demo-shop.localhost`, `e2emockmock1.localhost`, ...) và `404` cho host lạ hoặc đường dẫn khác.
- Báo cáo HTML ở `e2e-artifacts/mock/report/`; lỗi có screenshot và trace.

Hành trình thật cô lập (Apache + SQLite tạm, không fallback):

```powershell
npm run test:e2e:journey
```

- Chỉ chạy chế độ thật: thiếu PHP/Apache/vendor là lỗi ngay, không chuyển sang mock. Cần backend ở `../backend` có `vendor/autoload.php`, PHP có module Apache `php8apache2_4.dll` và Apache tìm được qua `APACHE_HTTPD_BIN` hoặc mặc định Laragon `C:/laragon/bin/apache` (có thể đặt `PHP_BIN`).
- Mỗi lần chạy tạo thư mục tạm mới, seed SQLite tạm, sao chép backend, dùng junction cho vendor/node_modules và dọn an toàn khi kết thúc.
- Chỉ gồm `datn-journey.real.spec.ts` và `guest-cod.real.spec.ts`.
- `datn-journey.real.spec.ts` gồm onboarding/trial/wizard/tạo shop mới, storefront, Puck draft/publish, cách ly A/B, sản phẩm mẫu của shop mới, khách đăng nhập OTP và mua hàng trên shop mới, COD và hoàn tất đơn trong quản trị. `guest-cod.real.spec.ts` kiểm tra mã đơn `ORD-XXXX-YYYYMMDDHHMMSS`, tên/số điện thoại và "thanh toán tiền mặt" trên storefront cô lập.
- OTP thật được đọc từ log Laravel trong workspace tạm; không bật `CUSTOMER_OTP_LOG` ngoài môi trường test.
- Báo cáo HTML ở `e2e-artifacts/journey-real/`; `/e2e-artifacts/` nằm trong `.gitignore`.

Smoke, Puck và hiệu năng:

```powershell
npm run test:e2e:smoke
npm run test:e2e:puck
$env:E2E_PERF = '1'
$env:E2E_REAL_STORE_URL = 'http://bep-nha.localhost:3000'
npm run test:e2e:perf
```

- `test:e2e:smoke` dùng Apache + SQLite demo cô lập cho platform/root/tenant, support workspace, billing và suspension.
- `test:e2e:puck` dùng cùng kiểu cô lập cho bố cục sản phẩm, trang tùy biến, trang mẫu và xuất bản trang about.
- `test:e2e:perf` đo Core Web Vitals khi đặt `E2E_PERF=1` và trỏ tới storefront thật.
- Các bộ real (journey/smoke/puck) cần backend và Apache/PHP module như mô tả trên; bộ mock không cần backend.
- `test:e2e:smoke` và `test:e2e:puck` đăng nhập bằng tài khoản do `demo:seed` tạo. Mật khẩu lấy từ `E2E_DEMO_PASSWORD` (mặc định `E2e-Demo-Pass-123456`) và được truyền thành `DATN_DEMO_PASSWORD` khi seed; phải khớp mật khẩu đã dùng cho lần seed đó. Bộ mock không cần đăng nhập demo.
- Playwright cần Chromium (`npx playwright install chromium` nếu máy chưa có).

## CI/CD

Chỉ có một workflow frontend: `.github/workflows/deploy.yml` — **Deploy frontend**.

- Kích hoạt: push lên `main` hoặc `workflow_dispatch`; job đầu tiên từ chối nếu `GITHUB_REF` không phải `refs/heads/main`.
- Setup Node `24` (cache npm), `npm ci`, `npm run lint`, `npm test`, `npm run build`; đóng gói `.next`, `public`, `package.json`, `package-lock.json`, `next.config.ts`. `npx tsc --noEmit` chỉ là kiểm tra local, không phải bước riêng trong workflow.
- Bước deploy chạy khi `workflow_dispatch` hoặc repository variable `VPS_AUTO_DEPLOY == 'true'`, dùng secrets `VPS_HOST`, `VPS_USER`, `VPS_PORT`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS` (không lưu giá trị trong repo/README). Workflow upload lên `/srv/tenantify-frontend`, cài dependency production bằng `npm ci --omit=dev`, chuyển symlink release, chạy PM2 process `tenantify-frontend` tại `127.0.0.1:3000`, healthcheck `GET /auth/login` với Host `tenantify.id.vn`, rollback release trước nếu lỗi.
- Build trên CI dùng env domain thật: API `https://api.tenantify.id.vn/api`, root `tenantify.id.vn`, platform `platform.tenantify.id.vn`, provinces API công khai, `NEXT_TELEMETRY_DISABLED=1`. Playwright E2E không chạy trong workflow này.

## Quay lui và giới hạn refactor

- Chia thay đổi thành lát cắt nhỏ: format/đổi tên thuần, tách module và sửa hành vi tách riêng; giữ đường export/import cũ (ví dụ `@/components/admin/FormFieldError`) tới khi consumer cuối chuyển xong.
- Khi có hồi quy: dừng nhân rộng lát cắt, ghi ca tái hiện, đưa riêng consumer bị ảnh hưởng về đường đã kiểm chứng hoặc revert riêng thay đổi gây lỗi theo quyền hiện hành; không reset cả repo, không stash/ghi đè WIP (gồm các thay đổi E2E đang dở). Kiểm tra lại ca lỗi và luồng liền kề trước khi tiếp tục.
- Giữ nguyên URL, deep link, query string, tiếng Việt, bàn phím, responsive, token màu, quyền, hợp đồng Laravel, cấu trúc Puck đã publish, làm tròn tiền, mã lỗi, cache và thanh toán. Không thêm phụ thuộc, nâng framework, đổi middleware hoặc đổi API trong đợt này nếu chưa duyệt riêng.
- Không đánh dấu hoàn thành kế hoạch cho tới khi QA/Codex kiểm tra độc lập; tài liệu chỉ ghi hiện trạng mã nguồn, không ghi nhận kết quả pass thay cho bằng chứng kiểm thử.

## Cấu trúc thư mục

```text
src/
├── app/                      # App Router route groups; page.tsx là điểm vào mỏng
├── features/                 # logic/UI/hook/type theo miền (admin, auth, storefront, superadmin...)
├── components/
│   ├── form/                 # Field, FormInput, FormTextarea, FormFieldError
│   ├── ui/                   # UI primitives + variant tương thích (input, textarea, dialog...)
│   ├── admin/ storefront/ superadmin/ address/ auth/ providers/
├── hooks/                    # hook dùng nhiều miền (use-debounced-value)
├── lib/                      # API client, envelope, query keys/results, schema, format
└── page-builder/             # config, components, editor, renderer, fields, services, extra

tests/                        # Vitest (G7): tests/**/*.test.{ts,tsx}
e2e/                          # Playwright specs (mock, journey thật, guest COD)
e2e-admin-review/             # Playwright admin review spec (mock)
e2e-smoke/                    # Playwright smoke và Puck layouts (Apache + SQLite tạm)
docs/                         # kiến trúc R12, kế hoạch refactor, hợp đồng Super Admin
```
