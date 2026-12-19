# DATN Frontend - Storefront, Merchant Admin và Super Admin

Frontend Next.js cho nền tảng thương mại điện tử đa tenant. Cùng một codebase phục vụ ba loại host:

- **Domain gốc**: marketing, đăng ký/đăng nhập merchant, tạo cửa hàng và Merchant Admin.
- **Platform domain**: đăng nhập và giao diện Super Admin.
- **Tenant subdomain**: storefront và luồng khách hàng (giỏ hàng, checkout, tài khoản).

Người mới bắt đầu: đọc [kiến trúc frontend sau R12](docs/FRONTEND_ARCHITECTURE.md) và [bảng chuyển Vitest sang `tests/`](docs/R12_G7.md).

## Công nghệ

- Next.js 16.3 (App Router, Turbopack)
- React 19.2
- TypeScript
- Tailwind CSS
- Puck Editor (`@puckeditor/core` 0.24) cho page builder
- Axios, TanStack Query, React Hook Form + Zod, Radix UI/shadcn-style components, lucide-react, sonner, recharts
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
│   ├── auth/                     # login, register, forgot/reset-password, accept-invitation, create-store
│   ├── onboarding/               # Điều hướng theo trạng thái tài khoản/cửa hàng
│   ├── subscription/             # Chọn dùng thử/gói cước
│   ├── admin/                    # Merchant Admin
│   │   ├── select-store/         # Chọn cửa hàng bằng card
│   │   ├── stores/               # Danh sách/quản lý cửa hàng
│   │   ├── products/             # Danh sách, tạo mới, chỉnh sửa sản phẩm
│   │   ├── orders/               # Danh sách và chi tiết đơn
│   │   ├── categories/ attributes/ variant-attributes/
│   │   ├── inventory/ locations/ media/
│   │   ├── customers/ discounts/ reviews/ staff/
│   │   ├── subscription/ notifications/ support-tickets/
│   │   ├── payments/             # Tổng quan, cod, reconciliations, refunds, report
│   │   └── online-store/         # Danh sách trang và trình dựng Puck
│   └── superadmin/               # Super Admin: tenants, users, plans, subscriptions,
│                                  # invoices, payments, support-access, support-tickets, settings...
└── (storefront)/[store]/         # Storefront theo host tenant
    ├── products/ collections/ cart/ checkout/{payment,success,vnpay-return}/
    ├── account/
    ├── [slug]/                   # Nội dung Puck (about/contact...)
    └── policies/[slug]/
```

## Kiến trúc và quy ước refactor

- Hướng phụ thuộc: `app → features → components dùng chung / hooks → lib`. `components/ui`, `components/form` và `lib` dùng chung không import feature, router hay API nghiệp vụ. `page.tsx` là điểm vào mỏng theo route; UI/trạng thái/hook theo miền nằm trong `src/features/<miền>/`. Code đặc thù một trang có thể đặt cạnh route trong thư mục riêng (ví dụ `admin/online-store/pages/`, `subscription/`, `select-store/StoreCard.tsx`).
- Form dùng chung: `components/form/Field.tsx` (label, dấu bắt buộc, hint, lỗi `role="alert"`), `FormInput.tsx`, `FormTextarea.tsx` và `FormFieldError.tsx`. `FormInput`/`FormTextarea` nhận `registration` đã có kiểu từ React Hook Form, giữ `ref`/`name`/`onChange`/`onBlur`, dùng ID truyền tường minh hoặc ID sinh ổn định, chỉ đặt `aria-invalid` khi có lỗi và nối `aria-describedby` cho hint/lỗi. `components/ui/input.tsx` và `textarea.tsx` có variant tương thích; mặc định của các nơi khác giữ nguyên. `FormFieldError` vẫn import được qua đường cũ `@/components/admin/FormFieldError`.
- Sản phẩm là ví dụ dùng chung giữa tạo và sửa: `features/admin/products/ProductCoreFields.tsx`, `ProductVariantsSection.tsx`, `ProductVariantRow.tsx`, `ProductSpecsSection.tsx`, `ProductImagesField.tsx`, `ProductFormActions.tsx`, `ProductPageHeader.tsx`, `product-submit.ts`, các hook `useProductForm`, `useNewProductImages`, `useEditProductData`, `useProductGallery`, `useCreateProductSubmit`, `useUpdateProductSubmit`. Schema, payload và ánh xạ lỗi 422 vẫn ở `src/lib/product-form-schema.ts`.
- Dữ liệu/query: key dùng chung ở `src/lib/query-keys.ts`; đọc envelope ở `src/lib/query-results.ts` (`adminRows`, `adminPageInfo`); hook theo miền ở `src/features/*/queries.ts` (admin, address, cart, catalog, checkout, customer-orders); `useAdminListQuery`/`useAdminPrefetch`/query options ở `src/features/admin/queries.ts` (nơi cần `AdminAccessProvider`); `useAdminInvalidate` ở `src/lib/admin-queries.ts`, `useAuthMeQuery` ở `src/lib/auth-queries.ts`, `useSuperadminListQuery` ở `src/lib/superadmin-queries.ts`. `src/lib/queries.ts` cũ đã thay bằng các module này; không thêm import component/provider vào module key/result dùng chung.
- Debounce: một hook `src/hooks/use-debounced-value.ts` dùng chung cho `HeaderSearch` và `page-builder/components/ProductSearch` (có test riêng).
- Page Builder: editor chia thành `page-builder/editor/` (model `page-editor-model.ts`, hook `usePageEditor*`, panel `HistoryPanel`, `TemplatePanel`, `ThemeKitPanel`, `EditorNotices`, `EditorToolbar`, viewport...) và vẫn tải động qua `app/(app)/admin/online-store/pages/[slug]/PageEditorLoader.tsx`; `config/` và `extra/render.tsx` giữ cấu hình/renderer. Các block/field giữ nguyên tên, props và schema đã lưu.
- Thư mục mới hiện có: `src/features/**`, `src/hooks/`, `src/components/form/` và các module route-local như `admin/online-store/pages/*`, `subscription/*`, `PageEditorLoader.tsx`; xem mục 9 của [kế hoạch](docs/FRONTEND_REFACTOR_PLAN.md) để biết từng route đã tách gì và các module không có route.

## Thêm trường form hoặc tính năng

### Thêm một trường vào form hiện có

1. Cập nhật schema/type ở `src/lib/*-schema.ts` (sản phẩm: `product-form-schema.ts`), giữ tên field API, thông báo tiếng Việt, chuyển chuỗi rỗng thành `null` bằng `nullableNumberInput` nếu là số và không đổi `0` thành rỗng; cập nhật mapper lỗi 422 nếu đường dẫn field mới.
2. Thêm field bằng `FormInput`/`FormTextarea` với `id` tường minh nếu selector/HTML ID đang được dùng, `registration={register("field", options)}`, `error={errors.field?.message}`; giữ `required`, `min`, `placeholder`, variant/class tương thích. Với dòng biến thể dùng `inputVariant="compact"` và index ổn định của `useFieldArray`. Không đăng ký hai lần, không dùng `any`, không chuyển sang `Controller` trừ khi control thật sự controlled.
3. Đặt UI dùng chung cho tạo và sửa trong component của `src/features/<miền>/`; giữ tải dữ liệu, reset và submit theo trang trong hook/page tương ứng. Khi cần context ở cây sâu dùng path có kiểu và subscribe theo trường.
4. Thêm/cập nhật test hành vi và đặc tả kế bên component/trang (payload, lỗi 422, giữ giá trị, focus, đổi shop/phản hồi muộn), rồi cập nhật bảng phụ lục kế hoạch nếu route/module thay đổi.

### Thêm tính năng hoặc route mới

1. Tạo `src/app/.../page.tsx` mỏng làm điểm vào; giữ server component khi chỉ đọc dữ liệu server, thêm `"use client"` ở biên nhỏ khi cần state/event. Không thêm trang trung gian chỉ để bọc một wrapper.
2. Đặt logic/UI/hook/type theo miền trong `src/features/<miền>/`; nếu chỉ một trang dùng, có thể đặt cạnh route trong thư mục riêng. `components/ui`, `components/form` và `lib` dùng chung không import ngược feature/router.
3. Dùng `queryKeys`/helper kết quả chung; nếu thêm query key thì cập nhật `query-keys.ts` và giữ chuỗi key, `enabled`, stale time, retry, invalidation hiện có. API HTTP tiếp tục qua `src/lib/api.ts`, `customerApi.ts`, `superadmin/api.ts`; không đổi cấu trúc envelope nếu chưa đối chiếu backend.
4. Thêm test kế bên và chạy các lệnh ở mục Kiểm thử; cập nhật `docs/FRONTEND_REFACTOR_PLAN.md` (quyết định route, module không route) và nếu đổi hợp đồng API/schema Puck thì xin duyệt riêng.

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
  - Query key và helper kết quả tách thành module độc lập không import component: `src/lib/query-keys.ts` (`queryKeys`, `cartSessionKey`) và `src/lib/query-results.ts` (`adminRows`, `adminPageInfo`). Hook dữ liệu theo miền nằm trong `src/features/<miền>/queries.ts` (admin, address, cart, catalog, checkout, customer-orders); auth và superadmin nằm ở `src/lib/auth-queries.ts` và `src/lib/superadmin-queries.ts`; hook admin cần `AdminAccessProvider` nằm ở `src/features/admin/queries.ts` (`useAdminListQuery`, `useAdminPrefetch`, các query options). `src/lib/admin-queries.ts` giữ `useAdminInvalidate`, `src/lib/auth-queries.ts` giữ `useAuthMeQuery`, `src/lib/superadmin-queries.ts` giữ `useSuperadminListQuery`. `src/lib/queries.ts` cũ đã được thay bằng các module này; không thêm import provider vào `lib` dùng chung.
  - `useAccessToken` (`src/lib/useAccessToken.ts`) đọc token qua `useSyncExternalStore`, dùng để gate query subscription/create-store mà không setState trong effect.
  - Consumer hiện tại dùng các module trên cho storefront (chrome/header/search/grids/reviews/collections/product detail/cart/checkout/success/vnpay-return/`CustomerAuthProvider`), admin (dashboard, products list, categories, attributes, media, staff, orders, inventory, reviews, discounts, customers, online-store pages), superadmin, subscription, create-store gate, `useStoreStatus`, `AdminAccessProvider`, `SuperAdminHeader`.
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

Bộ kiểm thử mục tiêu (ví dụ, chạy từ `DATN/frontend`; không ghi kết quả trong tài liệu, để Codex/QA lưu bằng chứng):

```powershell
npm test -- "src/app/(app)/admin/products" "src/features/admin/products" "src/components/form" "src/lib/product-form-schema" "src/lib/form-validation"
npm test -- "src/features/admin/queries" "src/lib/query-keys" "src/lib/query-results" "src/lib/api" "src/lib/customerApi"
npx tsc --noEmit
npm run lint
npm run build
npm run bundle:report:compare
git diff --check
git status -sb
```

Nếu npm shim lỗi trên Windows, dùng `node node_modules/vitest/vitest.mjs run --configLoader runner <filter...>`. Không chạy build đồng thời với dev dùng chung `.next`.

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

e2e/                          # Playwright specs
selenium/                     # Selenium E2E (Python, checkout thật)
```

