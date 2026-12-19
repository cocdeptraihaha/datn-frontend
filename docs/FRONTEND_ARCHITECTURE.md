# Kiến trúc frontend Tenantify sau R12

Tài liệu này giúp người mới tự tìm đúng chỗ sửa, giải thích được luồng dữ liệu và làm một thay đổi nhỏ sau 2–3 ngày làm quen. Nội dung bám theo cây mã hiện tại sau R12.

- **Mốc tham chiếu:** `9a4b35f` và cây mã hiện tại (19/12/2026).
- **Trạng thái R12 và bằng chứng nghiệm thu:** xem [FRONTEND_SIMPLIFICATION_R12.md](FRONTEND_SIMPLIFICATION_R12.md).
- **Đã hoàn thành độc lập:** một phiên agent độc lập đã thực hiện cả 7 đề bài; chưa có người học thật onboarding hoặc đo tăng tốc. Chi tiết ở [Bằng chứng đã xác minh](#evidence).
- **Tài liệu liên quan:** [kế hoạch R12](FRONTEND_SIMPLIFICATION_R12.md), [hợp đồng Super Admin](superadmin-contract.md).

> Quy ước trong tài liệu: `<root>` là host gốc (`NEXT_PUBLIC_ROOT_DOMAIN`), `<platform>` là host nền tảng (`NEXT_PUBLIC_PLATFORM_DOMAIN`), `<shop>` là host cửa hàng (`<tên>.<root>`). “Trước R12” chỉ là lịch sử, không phải đường dẫn đang dùng.

## Điều hướng nhanh

**Bảy đề bài**

| # | Đề bài | Đi tới |
|---|---|---|
| 1 | Thêm trường sản phẩm | [Luồng sản phẩm](#task-1) |
| 2 | Sửa đăng nhập | [Đăng nhập](#task-2) |
| 3 | Sửa cách hiển thị giá | [Hiển thị giá](#task-3) |
| 4 | Sửa checkout | [Checkout và thanh toán](#task-4) |
| 5 | Kiểm tra quyền | [Hai hệ quyền](#task-5) |
| 6 | Chuyển trạng thái đơn | [Đơn hàng](#task-6) |
| 7 | Sửa trang cửa hàng | [Puck](#task-7) |

**Lộ trình đọc:** [Ngày 1](#schedule-day-1) · [Ngày 2](#schedule-day-2) · [Ngày 3](#schedule-day-3)

**Nền tảng:** [Routing](#routing) · [SSR](#ssr) · [Tenant](#tenant) · [API](#api) · [Đăng nhập và quyền](#auth) · [TanStack Query](#cache) · [Thêm chức năng](#adding-feature) · [Chạy test](#testing) · [Bằng chứng R12](#evidence)

---

## 0. Bắt đầu ở đâu

| Bạn cần làm | Mở đầu tiên | Ghi chú |
|---|---|---|
| Hiểu vì sao một URL vào đúng màn hình | `src/middleware.ts` | Host quyết định nhiều hơn path. |
| Tìm màn hình của một URL | `src/app/.../page.tsx` | Route group `(app)`, `(storefront)`, `(marketing)` không xuất hiện trong URL. |
| Tìm logic của một màn hình | `src/features/<miền>/` | Chỉ mở `src/components/` khi UI được nhiều nơi dùng. |
| Tìm cache/invalidation | `src/lib/query-keys.ts`, `src/features/admin/queries.ts`, `src/lib/admin-list-mutations.ts` | Tên key quan trọng hơn tên file gọi. |
| Tìm request và header | `src/lib/api.ts`, `src/lib/customerApi.ts` | `/checkout` khách vãng lai không gắn token merchant. |
| Tìm quyền | `src/components/admin/AdminAccessProvider.tsx`, `src/components/superadmin/SuperAdminAccess.tsx` | Backend vẫn là nơi thực thi quyền cuối cùng. |
| Tìm test | `tests/` | Sau G7, vitest chỉ chạy `tests/**/*.test.{ts,tsx}`. |

Ba câu hỏi nên tự trả lời trước khi sửa:

1. Trang này chạy trên host nào: gốc, platform hay shop?
2. Dữ liệu này do server tải (SSR) hay do trình duyệt gọi sau hydrate?
3. Sau khi ghi dữ liệu, cache nào phải đổi và test nào đang khóa hành vi đó?

---

## 1. Bức tranh tổng thể

Frontend là một ứng dụng Next.js App Router, dùng React 19, TanStack Query, React Hook Form + Zod, Tailwind và Puck cho page builder. Cùng một codebase phục vụ ba loại host:

```mermaid
flowchart TD
  B["Trình duyệt"] --> M["src/middleware.ts"]
  M -->|host gốc| ROOT["(marketing) và (app)"]
  M -->|host platform| PLAT["(app)/superadmin"]
  M -->|host shop| SHOP["(storefront)/[store]"]
  ROOT --> ADMIN["Admin, Auth, Onboarding, Subscription"]
  SHOP --> SF["Storefront, Cart, Checkout, Account"]
  ADMIN --> Q1["TanStack Query + api.ts"]
  SF --> Q2["TanStack Query + api.ts / customerApi.ts"]
  PLAT --> Q3["TanStack Query + superadmin/api.ts"]
  Q1 --> API["Laravel API"]
  Q2 --> API
  Q3 --> API
```

### 1.1. Cây thư mục hiện tại

| Thư mục | Chứa gì | Quy tắc đọc |
|---|---|---|
| `src/app/` | URL, layout, metadata, SSR | Trang đơn giản được giữ JSX và logic gắn trực tiếp với trang. |
| `src/features/<miền>/` | Màn hình, hook, form, validation, kiểu dữ liệu của một nghiệp vụ | Ưu tiên đọc liền một nghiệp vụ thay vì nhảy theo loại file. |
| `src/components/` | UI nền, form, layout admin, storefront, provider | Chỉ đưa vào đây khi có nhiều nơi dùng thật. |
| `src/hooks/` | Hook React dùng chung | Ví dụ `use-debounced-value.ts`. Hook chuyên biệt ở lại feature. |
| `src/lib/` | Axios, envelope, query key, định dạng, tiện ích dùng chung | Không đặt màn hình vào đây. |
| `src/page-builder/` | Editor, cấu hình block, renderer, service trang | Giữ ranh giới editor / renderer / server. |
| `src/middleware.ts` | Phân luồng host và rewrite | Đọc trước khi debug mọi lỗi “sai trang”. |
| `tests/` | Toàn bộ Vitest sau G7 | Đặt tên theo miền và route, không đặt cạnh nguồn nữa. |

Các thư mục chính đang tồn tại trong `src/features/`: `address`, `admin`, `auth`, `cart`, `catalog`, `checkout`, `customer-orders`, `storefront`, `subscription`, `superadmin`. Trong `src/features/admin/` có các miền `categories`, `products`, `orders`, `customers`, `staff`, `inventory`, `locations`, `media`, `discounts`, `reviews`, `notifications`, `announcements`, `variant-attributes`, `product-spec-templates`, `payments`, `dashboard`, `stores`, `subscription`, `support-tickets`.

### 1.2. Ba loại phiên và khách vãng lai

| Loại | Host | Token | Nơi lưu |
|---|---|---|---|
| Merchant / staff | `<root>` | `access_token` + `tenant_id` | `localStorage` |
| Super Admin | `<platform>` | `access_token` | `localStorage` của origin platform (tách với root) |
| Khách hàng storefront | `<shop>` | `customer_token:<hostname>` | `sessionStorage` |
| Khách vãng lai | `<shop>` | không token | Giỏ theo `cart_session_id` trong `localStorage` |

Ba phiên này không dùng chung một token. Đây là lý do nhiều lỗi “đăng nhập rồi vẫn 401” thực chất là sai origin hoặc sai loại token.

---

<a id="routing"></a>
## 2. Host, domain, middleware và routing

### 2.1. Bảng phân luồng hiện tại

Đọc trực tiếp `src/middleware.ts`:

| Host | Path công khai | Hành vi |
|---|---|---|
| platform | `/superadmin`, `/superadmin/*`, `/auth/login` | Phục vụ trực tiếp |
| platform | `/admin*`, `/auth*` khác | Redirect sang `<root>` giữ path + query |
| platform | còn lại, kể cả `/` | Redirect sang `<platform>/superadmin` |
| gốc | `/superadmin*` | Redirect sang `<platform>` giữ path + query |
| gốc | còn lại | Phục vụ trực tiếp: `/`, `/auth/*`, `/onboarding`, `/subscription`, `/admin*` |
| shop | `/superadmin*` | Redirect sang `<platform>` |
| shop | `/admin*`, `/auth*` | Redirect sang `<root>` |
| shop | `/` | Rewrite thành `/<hostname>` |
| shop | còn lại | Rewrite thành `/<hostname><path>` |

`matcher` bỏ qua `/api`, `/_next`, `/_static`, `/_vercel` và path có phần mở rộng file.

```mermaid
flowchart LR
  U["URL vào"] --> H{"Host là gì?"}
  H -->|platform| P{"Path bắt đầu /superadmin hay /auth/login?"}
  P -->|Có| POK["Phục vụ trực tiếp"]
  P -->|Không| PR["Redirect platform / root"]
  H -->|gốc| R{"Path /superadmin?"}
  R -->|Có| RP["Redirect sang platform"]
  R -->|Không| ROK["Phục vụ tại gốc"]
  H -->|shop| S{"Path /admin, /auth hay /superadmin?"}
  S -->|admin/auth| SR["Redirect sang root"]
  S -->|superadmin| SP["Redirect sang platform"]
  S -->|khác| RW["Rewrite /shop + path"]
```

### 2.2. Điểm dễ nhầm

- `params.store` trong `src/app/(storefront)/[store]/...` là **hostname của shop**, không phải tenant ID.
- Route group `(app)`, `(storefront)`, `(marketing)` không có trong URL. Muốn biết URL thật, nhìn tên thư mục bên trong group.
- `/onboarding` và `/subscription` trên host shop bị rewrite thành `/<shop>/onboarding` và `/<shop>/subscription`, tức rơi vào trang nội dung `[slug]`, không phải wizard của merchant.
- `?switch=1` là tín hiệu “đừng tự khôi phục phiên cũ”, tránh vòng redirect khi đổi loại tài khoản hoặc origin.
- Platform chỉ phục vụ `/auth/login`; các `/auth/*` khác phải mở ở host gốc.

### 2.3. Debug và kiểm tra

- **Bắt đầu debug:** `src/middleware.ts`, sau đó mở đúng `src/app/.../page.tsx` mà path sau rewrite trỏ tới.
- **Kiểm tra host thực tế:** `NEXT_PUBLIC_ROOT_DOMAIN`, `NEXT_PUBLIC_PLATFORM_DOMAIN` trong `.env.local`; trên Windows/Local, root thường là `localhost`, platform là `platform.localhost`.
- **Test:** `tests/middleware.test.ts` (5 ca) khóa redirect/rewrite cho platform, root và shop.
- **Lệnh:** `npx vitest run tests/middleware.test.ts`.

---

<a id="ssr"></a>
## 3. SSR và vòng đời request

### 3.1. Cây layout

| File | Vai trò |
|---|---|
| `src/app/layout.tsx` | HTML, font, script áp theme trước khi paint, `AppThemeProvider`, `QueryProvider`. |
| `src/app/(app)/layout.tsx` | `AppThemeSync`, `Toaster` cho khu vực admin/auth. |
| `src/app/(app)/admin/layout.tsx` | `AdminStoreGate` → `AdminAccessProvider` → `AdminShell`. |
| `src/app/(app)/superadmin/layout.tsx` | `SuperAdminAccessProvider` + sidebar/header/support banner. |
| `src/app/(storefront)/layout.tsx` | SSR theme shop, `CustomerAuthProvider`, `StorefrontThemeProvider`, `CustomerLoginProvider`, overlay storefront. |
| `src/app/(marketing)/layout.tsx` | Landing tĩnh. |

### 3.2. Luồng SSR của storefront

```mermaid
sequenceDiagram
  participant B as Trình duyệt
  participant N as Next Server
  participant L as Storefront Layout
  participant P as Page Server
  participant A as Laravel API

  B->>N: GET / trên host shop
  N->>N: middleware rewrite /shop
  N->>L: render layout
  L->>A: getPublishedStorefrontTheme
  N->>P: render page
  P->>P: getPublishedSitePage("home")
  P->>A: GET /site-pages/home (X-Tenant-Host)
  A-->>P: published_data
  P-->>B: HTML + RSC
  B->>B: hydrate, QueryProvider, query phía client
```

Các file chính:

- `src/app/(storefront)/[store]/page.tsx`: gọi `getPublishedSitePage("home")`, chuẩn hóa thứ tự category/product, render `SitePageRenderer` hoặc fallback.
- `src/app/(storefront)/[store]/[slug]/page.tsx`: trang nội dung theo slug.
- `src/app/(storefront)/[store]/policies/[slug]/page.tsx`: trang chính sách.
- `src/app/(storefront)/[store]/products/[identifier]/page.tsx`: gọi `getPublishedProductLayout(identifier)`; chỉ render layout đã xuất bản nếu `isUsableLayoutPage`, ngược lại dùng `ProductDetailFallback`.
- `src/page-builder/services/site-pages-server.ts`: đọc `BACKEND_API_URL`, lấy host từ `x-forwarded-host` hoặc `host`, gửi `X-Tenant-Host`, bọc `cache()` của React và trả `null` khi lỗi để storefront vẫn còn khung.
- `src/lib/storefront-theme-server.ts`: tải theme/banner đã xuất bản cho layout.

Điểm quan trọng: storefront SSR chỉ đọc **bản đã xuất bản**. Bản nháp trong editor không đi qua đường này.

### 3.3. Phần chạy trên trình duyệt

Sau hydrate, các query TanStack Query mới chạy: tenant info, categories, cart, product detail, account, checkout. Vì vậy một trang có thể đã có HTML nhưng số liệu giỏ hàng vẫn đang tải.

`QueryProvider` (`src/components/providers/QueryProvider.tsx`) đặt mặc định:

- `staleTime: 60_000`
- `gcTime: 5 * 60_000`
- `retry`: không retry lỗi 4xx, retry tối đa 1 lần cho lỗi còn lại
- `refetchOnWindowFocus: false`

### 3.4. Debug và kiểm tra

- **Bắt đầu debug:** page file trong `src/app/(storefront)/...`, rồi `src/page-builder/services/site-pages-server.ts`.
- **Kiểm tra nhanh:** nếu SSR trả fallback, xem `BACKEND_API_URL` có được set cho server không; nếu thiếu, hàm trả `null` theo thiết kế.
- **Test:** `tests/page-builder/services/storefront-server-routing.test.ts`, `tests/pages/storefront/home.page.test.tsx`, `tests/pages/storefront/products-detail.page.test.tsx`, `tests/pages/storefront/products-detail-layout.page.test.tsx`, `tests/lib/storefront-theme.test.ts`.
- **Lệnh:** `npx vitest run tests/pages/storefront tests/page-builder/services/storefront-server-routing.test.ts tests/lib/storefront-theme.test.ts`.

---

<a id="tenant"></a>
## 4. Tenant và cách ly dữ liệu

### 4.1. Bốn tín hiệu tenant

| Tín hiệu | Nơi gửi | Dùng cho |
|---|---|---|
| Host | `X-Tenant-Host` trong `api.ts`, `customerApi.ts`, SSR server | Storefront và API công khai cần biết shop. |
| Tenant ID | `X-Tenant-Id` trong `api.ts` cho URL bắt đầu `/admin` | Admin API chọn shop theo membership. |
| `tenant_id` | `localStorage` | Nhớ shop đang chọn khi reload. |
| `X-Cart-Session` | `api.ts` và các mutation giỏ | Tách giỏ thường và giỏ “mua ngay”. |

Ngoài ra checkout thanh toán dùng `X-Payment-Token`, gửi đơn dùng `Idempotency-Key`.

### 4.2. Đổi shop

```mermaid
sequenceDiagram
  participant U as Người dùng
  participant P as AdminAccessProvider
  participant A as Laravel API
  participant Q as QueryClient
  participant L as localStorage

  U->>P: switchStore(storeId)
  P->>P: kiểm storeId có trong stores?
  P->>A: GET /admin/access-context (X-Tenant-Id: storeId)
  A-->>P: tenant, permissions, stores
  P->>P: token còn giống lúc bắt đầu?
  P->>P: response.tenant === storeId?
  P->>Q: cancelQueries()
  P->>L: ghi tenant_id
  P->>Q: xóa query, giữ access-context và auth/me
  P->>Q: setQueryData(access-context)
  P-->>U: true hoặc false
```

Đọc mã tại `src/components/admin/AdminAccessProvider.tsx`:

- `switchStore` từ chối shop ngoài danh sách `stores` (membership do `/admin/access-context` trả).
- Khóa chuyển bằng `switchLockRef`, tránh bấm chồng.
- Nếu token đổi giữa request, dừng và không ghi tenant mới.
- Nếu response trả tenant khác shop đã chọn, báo lỗi.
- Khi thành công, xóa toàn bộ query **trừ** `queryKeys.accessContext` và `queryKeys.authMe`.
- `can(permission)` trả `true` khi permissions có `"*"` hoặc đúng chuỗi quyền.
- Body access-context thiếu `tenant` hoặc `permissions` bị coi là không hợp lệ (fail closed).

`src/lib/useStoreStatus.ts` giữ shop đã chọn nếu còn membership, chọn shop duy nhất nếu chỉ có một, và xóa `tenant_id` cũ khi không còn hợp lệ.

### 4.3. Cảnh báo cache cần biết

Key list admin là `["admin", resource, params]`, **không chứa `tenantId`**. Cách ly hiện dựa vào ba việc:

1. `switchStore` xóa cache nghiệp vụ.
2. Một số màn hình render với `key={tenantId}` (ví dụ danh sách đơn).
3. Pending edit của optimistic mutation có key `["admin-list-edits", tenant, resource]`.

Khi thêm màn hình mới, nếu hiển thị dữ liệu theo shop, phải kiểm tra lại một trong ba lớp trên. Đây là điểm đã được ghi nhận từ G2, chưa phải lỗi đã xác minh.

### 4.4. Debug và kiểm tra

- **Bắt đầu debug:** `src/components/admin/AdminAccessProvider.tsx`, `src/lib/useStoreStatus.ts`, `src/lib/api.ts`.
- **Test:** `tests/components/admin/AdminAccessProvider.test.tsx` (13 ca), `tests/pages/admin/select-store.page.test.tsx` (5 ca), `tests/lib/useStoreStatus.test.ts` (12 ca), `tests/components/admin/AdminStoreGate.test.tsx`.
- **Lệnh:** `npx vitest run tests/components/admin/AdminAccessProvider.test.tsx tests/pages/admin/select-store.page.test.tsx tests/lib/useStoreStatus.test.ts`.

---

<a id="api"></a>
## 5. Vòng đời gọi API

### 5.1. Ba client

| Client | File | Ai dùng | Điểm khác biệt |
|---|---|---|---|
| `api` | `src/lib/api.ts` | Admin, storefront, checkout khách, superadmin | Gắn `X-Tenant-Host`, `X-Cart-Session`, `Authorization`, `X-Tenant-Id` cho `/admin`. |
| `customerApi` | `src/lib/customerApi.ts` | Khách đã đăng nhập | Token `customer_token:<hostname>` trong `sessionStorage`; 401 chỉ xóa token khách. |
| `axios` gốc | `axios` | Login, quên/đặt lại mật khẩu, chấp nhận lời mời | Không gắn token/header của admin; tránh dùng phiên cũ khi đang đăng nhập. |

`api.ts` có hai điểm rất dễ bỏ sót:

- Request `/checkout` **không** gắn `Authorization` của merchant. Khách vãng lai không được gửi token admin.
- Chỉ URL bắt đầu bằng `/admin` mới được gắn `X-Tenant-Id`; URL superadmin/khách không bị gắn nhầm.

### 5.2. Luồng một request

```mermaid
flowchart TD
  C["Component hoặc hook"] --> Q["TanStack Query / mutation"]
  Q --> AX["api.ts hoặc customerApi.ts"]
  AX --> I1["Request interceptor"]
  I1 --> H["Gắn host, cart session, token, tenant id"]
  H --> S["Laravel API"]
  S --> R["Response"]
  R --> E["unwrapData / unwrapEntity / unwrapList / unwrapMeta"]
  E --> Q
  Q --> U["UI"]
  R -->|401 admin/superadmin| L["Xóa token + tenant, về /auth/login"]
  R -->|401 customer| CT["Xóa customer token"]
```

### 5.3. Đọc envelope

Backend trả envelope dạng `{ data, meta, message }`. Các helper nằm ở `src/lib/apiEnvelope.ts`:

- `unwrapData`: lấy `data` của một đối tượng.
- `unwrapEntity`: lấy entity đơn.
- `unwrapList`: lấy danh sách.
- `unwrapMeta`: lấy `meta` (phân trang, `status_counts`, token thanh toán…).

Danh sách admin còn dùng `adminRows` và `adminPageInfo` trong `src/lib/query-results.ts`.

### 5.4. Debug và kiểm tra

- **Bắt đầu debug:** `src/lib/api.ts` → hook gọi request → `src/lib/apiEnvelope.ts`.
- **Test:** `tests/lib/api.test.ts` (27 ca), `tests/lib/customerApi.test.ts`, `tests/lib/apiEnvelope.test.ts`, `tests/lib/axiosRetry.test.ts`, `tests/lib/query-results.test.ts`.
- **Lệnh:** `npx vitest run tests/lib/api.test.ts tests/lib/customerApi.test.ts tests/lib/apiEnvelope.test.ts tests/lib/axiosRetry.test.ts`.

---

<a id="auth"></a>
<a id="task-2"></a>
## 6. Đăng nhập, onboarding và phân quyền

### 6.1. Luồng đăng nhập merchant

```mermaid
sequenceDiagram
  participant U as Người dùng
  participant F as LoginForm
  participant A as Laravel API
  participant S as localStorage
  participant D as adminDestination
  participant R as Router

  U->>F: email + mật khẩu
  F->>A: POST /auth/login (axios gốc)
  A-->>F: meta.token + data user
  F->>S: ghi access_token
  F->>F: queryClient.clear()
  F->>D: adminDestination(user)
  D-->>F: url + message
  F->>R: replace nội bộ hoặc window.location.replace
```

Đọc mã tại `src/features/auth/LoginForm.tsx`:

- `POST /auth/login` dùng `axios` gốc, không dùng `api`.
- User lấy ngay từ envelope login, không gọi thêm `/auth/me` để tránh rơi tài khoản nhiều shop.
- `queryClient.clear()` xóa cache cũ sau khi đăng nhập.
- `setLoginCompleted(true)` chặn effect khôi phục phiên chạy lại.

### 6.2. Đích đến sau đăng nhập

`src/features/auth/loginDestination.ts`:

| Điều kiện | Kết quả |
|---|---|
| Tài khoản platform (`is_platform_user`, `is_super_admin`, `platform_role`) và đang ở platform | `/superadmin` |
| Tài khoản platform nhưng đang ở root | Xóa token, sang `<platform>/auth/login?switch=1` kèm thông báo |
| Tài khoản merchant nhưng đang ở platform | Xóa token và tenant, sang `<root>/auth/login?switch=1` |
| Merchant ở root, nhiều shop | `/admin/select-store` |
| Merchant ở root, chưa có shop | `/onboarding` |
| Merchant ở root, một shop | `/admin` |

### 6.3. Khôi phục phiên và onboarding

- **Khôi phục phiên:** `LoginForm` dùng `useSyncExternalStore` đọc `localStorage.access_token`; nếu có và không có `?switch=1`, gọi `GET /auth/me`, rồi điều hướng như trên. Lỗi thì xóa `access_token` và hiện form.
- **Onboarding:** `src/app/(app)/onboarding/page.tsx` → `useAuthMeQuery` (`src/lib/auth-queries.ts`) → `resolveOnboarding` (`src/features/auth/onboarding/resolveOnboarding.ts`). Luật này **không** giống `adminDestination`: chỉ xét `is_super_admin`, không xử lý host/token, payload sai thì fail closed. Hai bộ luật được giữ tách có chủ đích (G3).

<a id="task-5"></a>
### 6.4. Hai hệ quyền

**Merchant:** `src/components/admin/AdminAccessProvider.tsx` và `src/lib/staffPermissions.ts`.

- Server trả `permissions` theo từng shop.
- UI dùng `can("orders.view")`, `can("products.update")`, `can("media.upload")`, `can("staff.manage")`, `can("site_pages.manage")`…
- 5 nhóm quyền staff nằm trong `STAFF_PERMISSION_GROUPS`: `orders`, `catalog`, `inventory`, `crm`, `design`.
- Quyền thực thi thật nằm ở backend; frontend chỉ ẩn/khóa thao tác.

**Super Admin:** `src/components/superadmin/SuperAdminAccess.tsx` và `src/lib/superadmin/contract.ts`.

- `PERMISSIONS` trong `contract.ts` map bí danh UI về key backend như `tenants.view`, `billing.manage`, `users.manage`.
- `SuperAdminAccessProvider` gọi `/superadmin/access-context`, fallback `/auth/me` khi API chưa sẵn sàng.
- Khi đang tải quyền, `can()` cho phép quyền `.view` để trang không nháy trắng; quyền ghi vẫn chờ dữ liệu thật.
- Quyền platform và quyền merchant là hai hệ độc lập, không dùng chung hằng số.

```mermaid
flowchart TD
  U["Người dùng"] --> H{"Host"}
  H -->|root| M["AdminAccessProvider"]
  H -->|platform| P["SuperAdminAccessProvider"]
  M --> AC["GET /admin/access-context"]
  P --> PC["GET /superadmin/access-context"]
  AC --> MP["permissions theo shop"]
  PC --> PP["permissions platform"]
  MP --> MC["can(permission)"]
  PP --> PCAN["can(permission, mode)"]
  MC --> UI["Ẩn, khóa hoặc hiện nút"]
  PCAN --> UI
  UI --> BE["Backend thực thi quyền"]
```

### 6.5. Debug và kiểm tra

- **Bắt đầu debug:** `src/features/auth/LoginForm.tsx`, `loginDestination.ts`, `src/middleware.ts`.
- **Test:** `tests/pages/auth/login.page.test.tsx`, `tests/lib/auth-queries.test.tsx`, `tests/lib/auth-storefront-schema.test.ts`, `tests/lib/useStoreStatus.test.ts`, `tests/middleware.test.ts`, `tests/components/admin/AdminAccessProvider.test.tsx`, `tests/lib/staffPermissions.test.ts`, `tests/components/superadmin/SuperAdminAccess.test.tsx`, `tests/lib/superadmin/contract.test.ts`.
- **Lệnh:** `npx vitest run tests/pages/auth tests/lib/auth-queries.test.tsx tests/components/admin/AdminAccessProvider.test.tsx tests/components/superadmin/SuperAdminAccess.test.tsx`.

---

<a id="cache"></a>
## 7. TanStack Query: cache, optimistic và invalidation

### 7.1. Query key hiện tại

Đọc `src/lib/query-keys.ts`. Các key quan trọng:

| Key | Dùng cho |
|---|---|
| `["tenant-info"]` | Thông tin shop ở storefront. |
| `["categories", params]` | Danh mục công khai. |
| `["products", params]` | Sản phẩm công khai. |
| `["admin", resource, params]` | Danh sách admin tổng quát. |
| `["admin", "products", params]` | Danh sách sản phẩm admin. |
| `["admin", "orders", identifier, "detail"]` | Chi tiết đơn ở trang `[identifier]`. |
| `["admin", "access-context"]` | Ngữ cảnh shop/permissions. |
| `["auth", "me"]` | Tài khoản hiện tại. |
| `["subscription", "plans"]`, `["subscription", "state"]` | Gói và trạng thái subscription. |
| `["superadmin", resource, params]` | Danh sách Super Admin. |
| `["cart"]`, `["cart", "session", sessionId]` | Giỏ thường và giỏ mua ngay. |
| `["orders", orderNumber]` | Kết quả đơn công khai. |
| `["checkout", "vnpay-callback", params]` | Kết quả VNPAY. |

Ngoài `query-keys.ts`, danh sách đơn còn dùng key nội bộ `["admin-order-detail", tenantId, orderId]` cho dialog. Đây là chỗ chưa thống nhất với key chi tiết ở trang `[identifier]` (C5 còn mở, xem G2).

### 7.2. Đọc danh sách admin

`src/features/admin/queries.ts`:

- `adminListQueryOptions(resource, params)` tạo `queryKey` và gọi `GET /admin/{resource}`.
- `useAdminListQuery` bật `keepPreviousData` để không nháy bảng khi đổi trang.
- `useAdminPrefetch` prefetch dashboard, site-pages, variant-attributes và các list phổ biến khi hover điều hướng.
- `useAdminInvalidate` được re-export từ `src/lib/admin-queries.ts`; nó invalidate `["admin", resource]` và, khi `storefront=true`, thêm `["products"]`, `["categories"]`.

### 7.3. Ghi có optimistic

`src/lib/admin-list-mutations.ts`:

```mermaid
sequenceDiagram
  participant C as Component
  participant M as useAdminListMutation
  participant Q as QueryClient
  participant A as API

  C->>M: mutate(id, preview, request, reconcile)
  M->>Q: đọc pending edits theo tenant + resource
  M->>Q: thêm preview vào ["admin-list-edits", tenant, resource]
  M->>A: request()
  A-->>M: result
  M->>M: tenant còn giống lúc bắt đầu?
  M->>Q: reconcile vào mọi cache ["admin", resource, params]
  M->>Q: xóa pending edit trong finally
  M->>Q: invalidate ["admin", resource] (+ storefront)
```

Điểm cần nhớ:

- `useOptimisticAdminRows` ghép pending edit lên dữ liệu server để UI thấy thay đổi ngay.
- Danh sách thật chỉ bị ghi sau khi API thành công; lỗi thì pending edit bị xóa và dòng trở về dữ liệu cũ.
- Mutation chặn trùng `id` đang chờ.
- Nếu tenant đổi giữa request, mutation bỏ reconcile/invalidate để không ghi nhầm shop.
- `insertAdminRow` chỉ chèn ở trang 1 và khi dòng khớp bộ lọc; `updateAdminRow` loại dòng không còn khớp bộ lọc.

### 7.4. Debug và kiểm tra

- **Bắt đầu debug:** key trong `src/lib/query-keys.ts`, hook query trong `src/features/admin/queries.ts`, mutation trong `src/lib/admin-list-mutations.ts`.
- **Test:** `tests/features/admin/queries.test.tsx`, `tests/lib/query-keys.test.ts`, `tests/lib/query-results.test.ts`, `tests/components/admin/TablePagination.test.tsx`.
- **Lệnh:** `npx vitest run tests/features/admin/queries.test.tsx tests/lib/query-keys.test.ts tests/lib/query-results.test.ts`.

---

<a id="task-1"></a>
## 8. CRUD sản phẩm — đề bài 1 “Thêm trường sản phẩm”

### 8.1. Đường đọc hiện tại

```mermaid
flowchart TD
  L["/admin/products"] --> LP["src/app/(app)/admin/products/page.tsx"]
  LP --> UL["useProductList"]
  UL --> AQ["useAdminListQuery('products')"]
  UL --> PLT["ProductListTable"]
  N["/admin/products/new"] --> NP["src/app/(app)/admin/products/new/page.tsx"]
  E["/admin/products/[identifier]"] --> EP["src/app/(app)/admin/products/[identifier]/page.tsx"]
  NP --> FL["ProductFormLayout"]
  EP --> FL
  FL --> GI["ProductGeneralInfoSection"]
  FL --> FS["ProductFormSections"]
  GI --> FORM["useProductForm + ProductFormValues"]
  FS --> SPEC["ProductSpecsSection"]
  FS --> VAR["ProductVariantsSection → ProductVariantRow"]
  NP --> CS["useCreateProductSubmit"]
  EP --> ED["useEditProductData"]
  EP --> US["useUpdateProductSubmit"]
  CS --> PS["buildProductRequestPayload + applyProductApiErrors"]
  US --> PS
  PS --> API["POST/PUT /admin/products"]
```

Các file chính:

- `src/app/(app)/admin/products/page.tsx`: danh sách.
- `src/app/(app)/admin/products/new/page.tsx`: tạo.
- `src/app/(app)/admin/products/[identifier]/page.tsx`: sửa.
- `src/features/admin/products/ProductFormLayout.tsx`: tiêu đề, nút quay lại, thẻ `<form>`.
- `src/features/admin/products/ProductGeneralInfoSection.tsx`: ảnh, tên, danh mục, thương hiệu, giá cơ bản, slug, mô tả; nhận `footer` cho checkbox `is_active` ở trang sửa.
- `src/features/admin/products/ProductFormSections.tsx`: thông số, biến thể, nút Hủy/Lưu.
- `src/features/admin/products/ProductFormSection.tsx`: khung section dùng chung cho 3 section.
- `src/features/admin/products/ProductImagesField.tsx`, `useNewProductImages.ts`, `useProductGallery.ts`: ảnh sản phẩm.
- `src/features/admin/products/ProductVariantsSection.tsx`, `ProductVariantRow.tsx`, `product-variant-rows.ts`: biến thể.
- `src/features/admin/products/useProductForm.ts`: RHF + `zodResolver(productFormSchema)`.
- `src/lib/product-form-schema.ts`: `ProductFormValues`, `productFormSchema`, `nullableNumberInput`, `buildVariantPayloads`, `specsToRecord`, `mapProductApiErrors`.
- `src/features/admin/products/product-submit.ts`: `buildProductRequestPayload`, `applyProductApiErrors`, `productApiErrorToastMessage`.

### 8.2. Luồng tạo

1. `useProductForm` dựng form từ `createEmptyProductForm`.
2. `useCreateProductSubmit` tạo dòng tạm bằng `temporaryAdminId` và `insertAdminRow`, rồi gọi `POST /admin/products` với `X-Tenant-Id`.
3. Ảnh: nén bằng `compressImageForUpload`, upload `POST /admin/media`, gắn `POST /admin/products/{id}/images`.
4. Ảnh biến thể: `persistVariantImages` (`src/components/admin/VariantImageField.tsx`) sau khi sản phẩm đã có id.
5. Thành công: `router.push("/admin/products")`; nếu lỗi ảnh biến thể thì chuyển sang trang sửa để người dùng thêm lại.
6. Lỗi 422: `mapProductApiErrors` đổi path backend về path form, `setError`, `setFocus` trường đầu.

### 8.3. Luồng sửa

1. `useEditProductData` gọi `GET /admin/products/{identifier}` và `GET /admin/categories`.
2. `buildProductFormValues` đổi dữ liệu API sang form; `mapProductGallery` tách ảnh sản phẩm/ảnh biến thể.
3. Form chỉ hydrate một lần theo khóa `${tenantId}:${identifier}` để không đè thay đổi đang nhập khi refresh ảnh.
4. `useUpdateProductSubmit` optimistic `updateAdminRow`, gọi `PUT /admin/products/{id}`, xử lý ảnh biến thể cũ/mới, rồi `router.push("/admin/products")`.
5. Xóa biến thể đã có: set `isDeleted` để giữ id cũ; biến thể mới thì xóa khỏi mảng.

### 8.4. Thêm một trường sản phẩm: checklist thực tế

Ví dụ thêm trường “chất liệu” đã có trong dữ liệu API nhưng chưa hiện. Nếu phải thêm mới hoàn toàn, cần backend trước; tài liệu này chỉ mô tả phía frontend.

1. Thêm kiểu và giá trị mặc định trong `src/lib/product-form-schema.ts` (`ProductFormValues`, `createEmptyProductForm`).
2. Nếu có ràng buộc, thêm vào `productFormSchema`.
3. Hiển thị và đăng ký trong `ProductGeneralInfoSection.tsx` bằng `FormInput`/`FormSelect`/`FormTextarea`.
4. Thêm vào payload trong `src/features/admin/products/product-submit.ts`.
5. Nếu backend trả lỗi theo tên trường mới, thêm vào `PRODUCT_FIELDS` trong `product-form-schema.ts`.
6. Nếu trường có trong dữ liệu sửa, cập nhật `buildProductFormValues` trong `src/features/admin/products/types.ts`.
7. Thêm/cập nhật test ở `tests/pages/admin/products-new.page.test.tsx`, `tests/pages/admin/products-detail.page.test.tsx`, `tests/lib/product-form-schema.test.ts` nếu hành vi thay đổi.

Không cần mở `ProductCoreFields` hay `ProductPageHeader`: hai file này đã được gộp/bỏ ở G1. Đây là lợi ích đọc hiểu chính của G1.

### 8.5. Debug và kiểm tra

- **Bắt đầu debug:** page tạo/sửa → `ProductGeneralInfoSection` → `useProductForm` → `product-submit.ts` → hook submit.
- **Test:** `tests/pages/admin/products-new.page.test.tsx`, `tests/pages/admin/products-detail.page.test.tsx`, `tests/features/admin/products/ProductFormLayout.test.tsx`, `tests/features/admin/products/ProductSpecsSection.test.tsx`, `tests/features/admin/products/ProductVariantRow.test.tsx`, `tests/features/admin/products/product-variant-rows.test.ts`, `tests/lib/product-form-schema.test.ts`, `tests/lib/image-compression.test.ts`.
- **Lệnh:** `npx vitest run tests/pages/admin/products-new.page.test.tsx tests/pages/admin/products-detail.page.test.tsx tests/features/admin/products tests/lib/product-form-schema.test.ts`.
- **Khoảng trống:** chưa có test đơn vị trực tiếp cho `useProductList`, `useCreateProductSubmit`, `useUpdateProductSubmit`; hiện được phủ qua page test.

---

<a id="task-6"></a>
## 9. Đơn hàng — đề bài 6 “Chuyển trạng thái đơn”

### 9.1. Đường đọc

```mermaid
flowchart TD
  L["/admin/orders"] --> P["src/app/(app)/admin/orders/page.tsx"]
  P --> C["AdminOrdersContent"]
  C --> H["useAdminOrders"]
  H --> LQ["useAdminListQuery('orders', params)"]
  H --> DQ["useQuery chi tiết theo openOrderId"]
  C --> T["OrderListTable / OrderFiltersBar"]
  C --> DLG["OrderDetailDialog"]
  D["/admin/orders/[identifier]"] --> DP["src/app/(app)/admin/orders/[identifier]/page.tsx"]
  DP --> DH["useOrderDetail"]
  DH --> API["GET /admin/orders/{identifier}"]
  DH --> ST["PUT /admin/orders/{identifier}/status"]
  DH --> COD["POST /admin/orders/{identifier}/cod/{kind}"]
```

### 9.2. Danh sách và chi tiết

- `src/app/(app)/admin/orders/page.tsx` bọc `Suspense`, lấy `tenantId`, `can("orders.view")`, `accessLoading`, rồi render `AdminOrdersContent` với `key={tenantId}`.
- `useAdminOrders` giữ tab, tìm kiếm, bộ lọc tài chính/fulfillment, trang.
- Một `detailQuery` phục vụ cả deep link `?orderId=` và dòng đang mở. Key là `["admin-order-detail", tenantId, openOrderId]`.
- `linkedOrderRetryable` và `linkedOrderPending` chỉ đúng khi `orderId` là số hợp lệ, để lỗi của dòng đang chọn không rò vào cảnh báo link.
- Cập nhật trạng thái dùng `useAdminListMutation("orders", true)`: optimistic preview, `PUT /admin/orders/{id}/status`, reconcile cache danh sách, cập nhật cache chi tiết, invalidate.
- COD dùng `POST /admin/orders/{id}/cod/{kind}`; không optimistic list vì không đổi cột danh sách.

### 9.3. Trang chi tiết

- `src/features/admin/orders/useOrderDetail.ts` gọi `GET /admin/orders/{identifier}`, giữ `allowed_actions` từ backend.
- `OrderDetailHeader` chỉ hiện các nút chuyển trạng thái/COD khi `allowed_actions` có `confirm`, `complete`, `cancel`, `dispatch`, `mark_delivered`, `record_cod_collection`, `record_cod_remittance`.
- `CodEvidenceDialog` ghi nhận thu tiền/đối soát; `useOrderReturnEvidence` upload ảnh gốc và `POST /admin/orders/{identifier}/returns`.
- Trang chi tiết hiện **không** có cờ chống gửi lặp như mutation danh sách; đây là khoảng trống C5 đã ghi ở G2, chưa sửa.

### 9.4. Vì sao không gộp hai nơi

Danh sách và trang chi tiết dùng cùng API nhưng khác key, khác chiến lược cập nhật (optimistic so với refetch) và khác UI. G2 chỉ gộp hai truy vấn chi tiết trùng nhau trong `useAdminOrders`, không gộp toàn bộ. Chi tiết trong [R12_G2.md](R12_G2.md).

### 9.5. Debug và kiểm tra

- **Bắt đầu debug:** `src/features/admin/orders/useAdminOrders.ts`, `AdminOrdersContent.tsx`, `OrderDetailHeader.tsx`.
- **Test:** `tests/pages/admin/orders-list.page.test.tsx`, `tests/pages/admin/orders-detail.page.test.tsx`, `tests/components/admin/OrderDetailDialog.test.tsx`, `tests/components/admin/OrderDetailDialog.payments.test.tsx`, `tests/components/admin/CodEvidenceDialog.test.tsx`, `tests/components/admin/OrderInvoicePanel.test.tsx`, `tests/components/admin/OrderRefundPanel.test.tsx`, `tests/lib/orderStatus.test.ts`.
- **Lệnh:** `npx vitest run tests/pages/admin/orders-list.page.test.tsx tests/pages/admin/orders-detail.page.test.tsx tests/components/admin/OrderDetailDialog.test.tsx tests/components/admin/CodEvidenceDialog.test.tsx`.

---

<a id="task-4"></a>
## 10. Storefront, giỏ, checkout và thanh toán — đề bài 4 “Sửa checkout”

### 10.1. Luồng đầy đủ

```mermaid
flowchart LR
  H["Host shop"] --> M["middleware rewrite /shop"]
  M --> HOME["Trang chủ / sản phẩm"]
  HOME --> ADD["Thêm giỏ / Mua ngay"]
  ADD --> CART["/cart"]
  CART --> CHECKOUT["/checkout"]
  CHECKOUT --> QUOTE["POST /checkout/quote"]
  QUOTE --> SUBMIT["POST /checkout + Idempotency-Key"]
  SUBMIT -->|COD| SUCCESS["/checkout/success"]
  SUBMIT -->|Banking| PAY["/checkout/payment"]
  PAY --> STATUS["GET /checkout/sepay-bank-hub/status"]
  PAY --> SIM["POST /checkout/sepay-bank-hub/simulate"]
```

### 10.2. Server tải gì, trình duyệt tải gì

- **Server:** layout storefront, theme/banner đã xuất bản, trang nội dung đã xuất bản, layout sản phẩm đã xuất bản.
- **Trình duyệt:** tenant info, categories, sản phẩm, giỏ, báo giá, gửi đơn, trạng thái thanh toán, tài khoản khách.

### 10.3. Giỏ hàng

- `src/features/cart/queries.ts`:
  - `useCartQuery(enabled, cartSession)` gọi `/cart`; nếu có `cartSession` thì dùng key `["cart","session",sessionId]` và header `X-Cart-Session`.
  - `useAddCartItemMutation`, `useUpdateCartItemMutation`, `useRemoveCartItemMutation` cập nhật optimistic, giữ thứ tự dòng, rollback khi lỗi.
  - `useBuyNowCheckout` tạo session `buynow_...`, đặt dữ liệu tạm vào cache riêng rồi điều hướng `/checkout?buy_session=...`; giỏ thường không bị đụng.
- `src/features/storefront/cart/cart-math.ts`: `cartSubtotal`, `cartItemCount`, `formatCartPrice`.
- Trang `/cart`: `src/app/(storefront)/[store]/cart/page.tsx` dùng `useCartQuery`, `useCartLineActions`, `CartPageItem`.

### 10.4. Báo giá

`src/features/checkout/useCheckoutQuote.ts`:

- Chỉ chạy khi giỏ sẵn sàng và shop không bị tạm dừng.
- Lấy `buy_session` hoặc `cart_session_id`, gọi `POST /checkout/quote`.
- Giữ `idempotencyKey`; đổi coupon thì xóa quote cũ và lấy quote mới.
- Phân biệt `quote_stale` (giá đổi, phải xác nhận lại) và `quote_expired` (phiên giá hết hạn, tải lại rồi xác nhận lại).

### 10.5. Gửi đơn

`src/features/checkout/useCheckoutSubmit.ts`:

- Chặn khi đang gửi, đang đồng bộ giỏ, hoặc chưa có quote hiển thị.
- Kiểm tra địa chỉ trước khi gửi.
- Gọi `POST /checkout` với `quote_token`, `Idempotency-Key`, `coupon_code`.
- Khách đã đăng nhập dùng `customerApi`; khách vãng lai dùng `api` (không có token merchant cho `/checkout`).
- COD → `/checkout/success`; banking → lưu `sepay_payment_token:<order>` vào `sessionStorage` rồi sang `/checkout/payment`.
- Lỗi 422 map về từng trường; lỗi `tenant_suspended` hiện thông báo tạm dừng.

### 10.6. Thanh toán

- `/checkout/payment`: `PaymentStatusContent` đọc token bằng `usePaymentToken`, gọi `GET /checkout/sepay-bank-hub/status` với header `X-Payment-Token`, poll mỗi 4 giây.
- Nút mô phỏng gọi `POST /checkout/sepay-bank-hub/simulate`; response 202 chỉ là “đã nhận”, không được coi là đã thanh toán. Trạng thái thật vẫn do query status quyết định.
- `/checkout/success`: `useOrderQuery(orderNumber)` gọi `GET /orders/{order_number}`.
- `/checkout/vnpay-return`: `useVnpayCallbackQuery` gọi `GET /checkout/vnpay-callback`.
- Tài khoản khách: `src/app/(storefront)/[store]/account/page.tsx` dùng `useCustomerAuth`, `useCustomerOrdersQuery`, `useCustomerOrderDetailQuery`, `OrderHistoryTable`, `OrderResumePaymentButton`, `PaymentNoticesPanel`.

### 10.7. Tạm dừng nhận đơn

`useStorefrontSuspension` và `src/lib/storefront-suspension.ts` đọc trạng thái shop; khi tạm dừng, nút thanh toán bị khóa và checkout hiện cảnh báo. Đây là hành vi UI; quyết định cuối vẫn ở backend.

### 10.8. Debug và kiểm tra

- **Bắt đầu debug:** `src/features/checkout/CheckoutView.tsx` → `useCheckoutQuote.ts` → `useCheckoutSubmit.ts` → `src/features/checkout/queries.ts`.
- **Test:** `tests/pages/storefront/checkout.page.test.tsx` (10 ca), `tests/pages/storefront/checkout-payment.page.test.tsx` (19 ca), `tests/pages/storefront/checkout-success.page.test.tsx`, `tests/pages/storefront/checkout-vnpay-return.page.test.tsx`, `tests/pages/storefront/cart.page.test.tsx`, `tests/features/checkout/useCheckoutQuote.test.tsx`, `tests/features/checkout/useCheckoutSubmit.test.tsx`, `tests/features/checkout/queries.test.tsx`, `tests/features/checkout/CheckoutSummarySection.test.tsx`, `tests/features/checkout/payment/usePaymentCopy.test.tsx`, `tests/features/cart/queries.test.tsx`, `tests/features/storefront/cart/*`.
- **Lệnh:** `npx vitest run tests/pages/storefront tests/features/checkout tests/features/cart tests/features/storefront/cart`.

---

<a id="task-7"></a>
## 11. Puck Page Builder — đề bài 7 “Sửa trang cửa hàng”

### 11.1. Đường đọc

```mermaid
flowchart TD
  LP["/admin/online-store/pages"] --> LIST["src/app/(app)/admin/online-store/pages/page.tsx"]
  LIST --> CAT["useSitePageCatalog"]
  LIST --> CREATE["useCreatePageForm / useLayoutCreation"]
  ED["/admin/online-store/pages/[slug]"] --> LOADER["PageEditorLoader"]
  LOADER --> EDITOR["PageEditor"]
  EDITOR --> PUCK["Puck + puckConfig"]
  EDITOR --> DRAFT["usePageEditorDraft"]
  EDITOR --> PUBLISH["usePageEditorPublish"]
  EDITOR --> HISTORY["usePageEditorHistory"]
  DRAFT --> SVC["services/site-pages.ts"]
  PUBLISH --> SVC
  HISTORY --> SVC
  SVC --> API["/admin/site-pages/..."]
  STORE["Storefront SSR"] --> SERVER["services/site-pages-server.ts"]
  SERVER --> RENDER["renderer/SitePageRenderer"]
```

### 11.2. Editor và block

- `src/app/(app)/admin/online-store/pages/[slug]/page.tsx` là điểm vào; `PageEditorLoader.tsx` tải `PageEditor` động với `ssr: false`.
- `src/page-builder/editor/PageEditor.tsx` ghép `Puck` với `puckConfig`, các panel `TemplatePanel`, `ThemeKitPanel`, `HistoryPanel`, `EditorToolbar`, preview.
- `src/page-builder/config/puck.config.tsx` khai báo category, component, field, default cho editor.
- `src/page-builder/extra/config.tsx`, `extra/blocks/*` mở rộng thêm block.
- `src/page-builder/renderer/SitePageRenderer.tsx` render bằng `src/page-builder/config/render.config.tsx`, tách khỏi `puck.config.tsx`. `tests/page-builder/config/render.config.test.ts` khóa ranh giới không import ngược editor.
- `src/page-builder/site-page-schema.ts` validate dữ liệu trang: loại block, độ sâu, kích thước payload, màu, slot.

### 11.3. Lưu nháp và xuất bản

- `usePageEditorDraft` nhận `onChange`, validate schema, debounce 1 giây (`SAVE_DEBOUNCE_MS = 1000`), gọi `saveSitePageDraft` (`PUT /admin/site-pages/{slug}/draft`, kèm `expected_version`).
- Nếu 409: trạng thái `conflict`, không tự ghi đè.
- Nếu lỗi khác: trạng thái `error`, không mất dữ liệu đang nhập.
- `usePageEditorPublish` chỉ chạy khi `saveState === "saved"`; gọi `publishSitePage` (`POST /admin/site-pages/{slug}/publish`, kèm `expected_version`), rồi `router.refresh()`.
- `usePageEditorHistory` tải `GET /admin/site-pages/{slug}/versions`, khôi phục bằng `POST .../versions/{version}/restore`; khôi phục chỉ đưa vào **bản nháp**, không tự xuất bản.
- Dữ liệu công khai chỉ là bản đã xuất bản: `getPublishedSitePage`/`getPublishedProductLayout` ở `services/site-pages-server.ts` trả dữ liệu published; editor không đi qua đường này.

### 11.4. Thêm hoặc sửa một block

1. Xác định block thuộc nhóm nào trong `src/page-builder/config/puck.config.tsx` hoặc `src/page-builder/extra/config.tsx`.
2. Nếu là block mới, thêm component render trong `src/page-builder/components/` (hoặc `extra/blocks/`), khai báo props/field và default.
3. Thêm loại block vào `SITE_PAGE_COMPONENT_TYPES` trong `src/page-builder/site-page-schema.ts` nếu là loại mới.
4. Thêm render tương ứng vào `src/page-builder/config/render.config.tsx`.
5. Kiểm tra dữ liệu cũ vẫn đọc được; không đổi định dạng đã lưu.
6. Test: `tests/page-builder/config/puck.config.test.tsx`, `tests/page-builder/config/render.config.test.ts`, `tests/page-builder/site-page-schema.test.ts`, `tests/page-builder/renderer/SitePageRenderer.test.tsx`, `tests/pages/admin/online-store-pages-list.page.test.tsx`, `tests/page-builder/editor/PageEditor.test.tsx`.

### 11.5. Debug và kiểm tra

- **Bắt đầu debug:** `PageEditorLoader` → `PageEditor` → `usePageEditorDraft` → `services/site-pages.ts`; phía công khai mở `services/site-pages-server.ts` → `SitePageRenderer`.
- **Test:** `tests/page-builder/editor/PageEditor.test.tsx`, `tests/page-builder/editor/PageEditor.layouts.test.tsx`, `tests/page-builder/editor/UnpublishedChanges.test.tsx`, `tests/page-builder/editor/TemplatePicker.test.tsx`, `tests/page-builder/editor/ThemeKitPicker.test.tsx`, `tests/page-builder/services/site-pages.test.ts`, `tests/page-builder/services/storefront-server-routing.test.ts`, `tests/page-builder/renderer/SitePageRenderer.test.tsx`, `tests/page-builder/site-page-schema.test.ts`.
- **Lệnh:** `npx vitest run tests/page-builder tests/pages/admin/online-store-pages-list.page.test.tsx`.
- **Giới hạn kiểm thử:** Vitest không mô phỏng thao tác kéo–thả thật trong Puck; hành vi kéo–thả, xuất bản, khôi phục và cách ly shop được kiểm trong 4/4 kịch bản Puck ở G6 trên SQLite cô lập.

---

<a id="task-3"></a>
## 12. Hiển thị giá — đề bài 3 “Sửa cách hiển thị giá”

Hiện chưa có một hàm chuẩn duy nhất cho mọi màn hình. Trước khi sửa, xác định phạm vi output:

| Nơi | Hàm/định dạng | Ghi chú |
|---|---|---|
| Dùng chung UI | `formatMoney` trong `src/lib/format.ts` | `Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 })`. |
| Giỏ/storefront | `formatCartPrice` trong `src/features/storefront/cart/cart-math.ts` | Dùng cho giỏ và các chỗ cùng kiểu tiền. |
| Checkout | `formatVnd` trong `src/features/checkout/checkout-helpers.ts` | G4 đã gom 5 chỗ trong checkout về hàm này. |
| Dashboard/subscription/invoice | Formatter riêng trong `dashboard-format.ts`, `subscriptionTypes.ts`, `superadmin/invoices/format.ts` | Có thể khác hậu tố/làm tròn; chưa gom toàn cục (C3 còn mở). |
| Nhập tiền | `parseVndAmount` trong `src/lib/format.ts` | Chỉ dùng cho input, không dùng để hiển thị. |

Muốn sửa một quy tắc hiển thị, làm theo thứ tự:

1. Xác định màn hình đích và tìm formatter đang dùng.
2. Nếu chỉ trong checkout, sửa `formatVnd`.
3. Nếu trong giỏ/storefront, sửa `formatCartPrice`.
4. Nếu là admin dùng chung, sửa `formatMoney`.
5. Nếu là dashboard/subscription/invoice, sửa formatter cục bộ của miền đó; không gom toàn bộ nếu chưa đối chiếu output.
6. Chạy test hiển thị tiền ở màn hình liên quan; `tests/lib/format.test.ts` hiện chỉ test `parseVndAmount`, chưa khóa output `formatMoney`.

**Debug:** mở màn hình → tìm `formatMoney`/`formatCartPrice`/`formatVnd`/`Intl.NumberFormat` trong file và các component con.
**Test:** `tests/lib/format.test.ts`, `tests/features/checkout/CheckoutSummarySection.test.tsx`, `tests/pages/storefront/cart.page.test.tsx`, `tests/pages/storefront/checkout.page.test.tsx`, `tests/components/storefront/ProductCard.test.tsx`.

---

## 13. Bảy đề bài đọc hiểu — bảng tra nhanh

| # | Đề bài | Bắt đầu ở | Đi tiếp | Test chính |
|---|---|---|---|---|
| 1 | Thêm trường sản phẩm | `src/app/(app)/admin/products/new/page.tsx` và `[identifier]/page.tsx` | `ProductGeneralInfoSection` → `useProductForm` → `product-submit.ts` → hook submit | `tests/pages/admin/products-new.page.test.tsx`, `products-detail.page.test.tsx`, `tests/lib/product-form-schema.test.ts` |
| 2 | Sửa đăng nhập | `src/features/auth/LoginForm.tsx` | `loginDestination.ts` → `src/lib/api.ts` → `src/middleware.ts` | `tests/pages/auth/login.page.test.tsx`, `tests/lib/auth-queries.test.tsx`, `tests/middleware.test.ts` |
| 3 | Sửa cách hiển thị giá | `src/lib/format.ts` | `formatCartPrice`, `formatVnd`, formatter theo miền | `tests/lib/format.test.ts`, `tests/features/checkout/CheckoutSummarySection.test.tsx` |
| 4 | Sửa checkout | `src/features/checkout/CheckoutView.tsx` | `useCheckoutQuote` → `useCheckoutSubmit` → `queries.ts` → payment | `tests/pages/storefront/checkout*.page.test.tsx`, `tests/features/checkout/*` |
| 5 | Kiểm tra quyền | `src/components/admin/AdminAccessProvider.tsx` | `staffPermissions.ts`, `SuperAdminAccess.tsx`, `superadmin/contract.ts` | `tests/components/admin/AdminAccessProvider.test.tsx`, `tests/lib/staffPermissions.test.ts`, `tests/components/superadmin/SuperAdminAccess.test.tsx` |
| 6 | Chuyển trạng thái đơn | `src/features/admin/orders/useAdminOrders.ts` | `OrderDetailHeader.tsx` → `useOrderDetail.ts` | `tests/pages/admin/orders-list.page.test.tsx`, `orders-detail.page.test.tsx` |
| 7 | Sửa trang cửa hàng | `src/app/(app)/admin/online-store/pages/[slug]/page.tsx` | `PageEditorLoader` → `PageEditor` → `site-pages.ts` → `site-pages-server.ts` | `tests/page-builder/*`, `tests/pages/admin/online-store-pages-list.page.test.tsx` |

---

<a id="adding-feature"></a>
## 14. Thêm một chức năng mới

### 14.1. Cây quyết định

```mermaid
flowchart TD
  A["Yêu cầu mới"] --> B{"Có URL mới?"}
  B -->|Có| C["Thêm page.tsx trong src/app đúng route group"]
  B -->|Không| D{"Là nghiệp vụ của miền nào?"}
  C --> D
  D --> E["Tạo/ sửa src/features/<miền>/"]
  E --> F{"UI dùng lại ở 2+ nơi?"}
  F -->|Có| G["Đưa UI nền vào src/components/"]
  F -->|Không| H["Giữ trong feature"]
  E --> I{"Cần query key mới?"}
  I -->|Có| J["Thêm vào src/lib/query-keys.ts"]
  J --> K["Hook query/mutation gần feature hoặc lib dùng chung"]
  K --> L["Viết test trong tests/ đúng miền"]
  H --> L
  G --> L
```

### 14.2. Các bước thực tế

1. **Xác định host/URL.** Ghi rõ trang chạy trên root, platform hay shop. Nếu URL mới, thêm `page.tsx` vào đúng group; không tạo route ngoài `src/app/`.
2. **Xác định dữ liệu.** Nếu là danh sách admin đơn giản, dùng `useAdminListQuery(resource, params)`; nếu là nghiệp vụ riêng, đặt hook trong `src/features/<miền>/`.
3. **Xác định quyền.** Merchant dùng `useAdminAccess().can("...")`; Super Admin dùng `useSuperAdminAccess().can(...)`. Không tự tạo chuỗi quyền mới nếu backend chưa có.
4. **Xác định cache.** Thêm key vào `query-keys.ts`; nếu ghi dữ liệu, chọn invalidate hay optimistic. Danh sách admin có sẵn `useAdminListMutation`.
5. **Xác định UI dùng chung.** Chỉ đưa vào `src/components/` khi có ít nhất 2 consumer thật; không tạo wrapper chỉ chuyển props.
6. **Viết test.** Đặt trong `tests/features/<miền>/`, `tests/components/<khu>/`, `tests/pages/<khu>/`, `tests/lib/` hoặc `tests/page-builder/`. Tên test phải nói hành vi, không nói tên file.
7. **Chạy kiểm tra.** `npx vitest run <đường dẫn test>`, `npx tsc --noEmit`, `npx eslint <file đã sửa>`, `git diff --check`. Chạy `npm test` khi thay đổi lan rộng.
8. **Cập nhật tài liệu này** nếu luồng hoặc đường đọc thay đổi.

### 14.3. Hai ví dụ an toàn

- **Hiển thị một trường đã có trong dữ liệu** (ví dụ email khách trong chi tiết đơn): chỉ sửa component hiển thị trong `src/features/admin/orders/`, không đổi API; thêm assertion vào test trang/dialog tương ứng.
- **Thêm một block tĩnh cho Puck**: thêm component, khai báo trong `puck.config.tsx`, `render.config.tsx`, `site-page-schema.ts`; test schema/renderer. Không đổi dữ liệu đã lưu.

### 14.4. Điều không nên làm

- Không tạo tầng `core/`, `shared/`, repository, use case hoặc CRUD tổng quát chỉ để đồng bộ cấu trúc.
- Không sao chép logic dùng chung để giảm số lần mở file.
- Không đổi API contract, quyền, markup hoặc style khi nhiệm vụ chỉ là đọc hiểu.
- Không thêm file chỉ để trả về một component từ page.

---

<a id="testing"></a>
## 15. Chạy test và kiểm tra

### 15.1. Cấu hình hiện tại

`vitest.config.mts` chỉ chạy:

```text
tests/**/*.test.{ts,tsx}
```

Test cũ trong `src/` đã được chuyển ở G7; đừng đặt test mới cạnh nguồn.

### 15.2. Lệnh thường dùng

| Mục đích | Lệnh |
|---|---|
| Toàn bộ Vitest | `npm test` |
| Một file | `npx vitest run tests/pages/admin/orders-list.page.test.tsx` |
| Một thư mục | `npx vitest run tests/features/checkout` |
| TypeScript | `npx tsc --noEmit` |
| Lint toàn bộ | `npm run lint` |
| Lint phạm vi sửa | `npx eslint <đường dẫn file>` |
| Build production | `npm run build` |
| Kiểm tra khoảng trắng | `git diff --check` |
| E2E bộ mặc định | `npm run test:e2e` |
| E2E journey Laravel cục bộ | `npm run test:e2e:journey` |
| E2E smoke | `npm run test:e2e:smoke` |
| E2E Puck | `npm run test:e2e:puck` |
| E2E hiệu năng | `npm run test:e2e:perf` |

Trên Windows, nếu `npx vitest` gặp lỗi config loader, dùng cách R12 đã dùng:

```powershell
node node_modules/vitest/vitest.mjs run --configLoader runner tests/features/checkout
```

### 15.3. E2E và giới hạn an toàn

- `npm run test:e2e` chạy bộ mặc định theo `playwright.config.ts`; kiểm tra suite trước khi chạy.
- `npm run test:e2e:journey` cần `E2E_JOURNEY_RUN_ROOT` trỏ thư mục tạm mới và backend Laravel cục bộ chạy Apache + SQLite cô lập.
- Không chạy E2E ghi dữ liệu trên PostgreSQL dùng chung, không dùng thông tin thật, không gọi dịch vụ thanh toán thật.

### 15.4. Chọn test theo thay đổi

| Thay đổi | Test tối thiểu |
|---|---|
| Middleware/host | `tests/middleware.test.ts` |
| API client/header | `tests/lib/api.test.ts`, `tests/lib/customerApi.test.ts` |
| Query key/cache | `tests/lib/query-keys.test.ts`, `tests/lib/query-results.test.ts`, `tests/features/admin/queries.test.tsx` |
| Auth/login | `tests/pages/auth/login.page.test.tsx`, `tests/lib/auth-queries.test.tsx` |
| Quyền merchant | `tests/components/admin/AdminAccessProvider.test.tsx`, `tests/lib/staffPermissions.test.ts` |
| Quyền platform | `tests/components/superadmin/SuperAdminAccess.test.tsx`, `tests/lib/superadmin/contract.test.ts` |
| Sản phẩm | `tests/pages/admin/products-new.page.test.tsx`, `tests/pages/admin/products-detail.page.test.tsx`, `tests/lib/product-form-schema.test.ts` |
| Đơn hàng | `tests/pages/admin/orders-list.page.test.tsx`, `tests/pages/admin/orders-detail.page.test.tsx` |
| Checkout | `tests/pages/storefront/checkout*.page.test.tsx`, `tests/features/checkout/*` |
| Puck | `tests/page-builder/*`, `tests/pages/admin/online-store-pages-list.page.test.tsx` |
| Định dạng tiền | `tests/lib/format.test.ts` và test màn hình liên quan |

---

<a id="schedule"></a>
## 16. Lộ trình đọc thử 3 ngày

Đây là gợi ý thứ tự, không phải cam kết thời gian học. Một phiên agent độc lập đã hoàn thành cả 7 đề bài; chưa có người học thật onboarding hoặc đo tăng tốc.

<a id="schedule-day-1"></a>
### Ngày 1 — URL, host, SSR, đăng nhập, quyền

**Đọc:**

1. `.env.example` và các biến `NEXT_PUBLIC_ROOT_DOMAIN`, `NEXT_PUBLIC_PLATFORM_DOMAIN`, `NEXT_PUBLIC_API_BASE_URL`, `BACKEND_API_URL`.
2. `src/middleware.ts`.
3. `src/app/layout.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/admin/layout.tsx`, `src/app/(app)/superadmin/layout.tsx`, `src/app/(storefront)/layout.tsx`.
4. `src/features/auth/LoginForm.tsx`, `loginDestination.ts`, `src/features/auth/onboarding/resolveOnboarding.ts`.
5. `src/components/admin/AdminAccessProvider.tsx`, `src/components/superadmin/SuperAdminAccess.tsx`.

**Tự kiểm tra:**

- Mở `<root>/admin`, `<platform>/superadmin`, `<shop>/` và giải thích vì sao mỗi URL vào đúng nhánh.
- Giải thích `tenant_id` được ghi ở đâu và vì sao `switchStore` phải xóa cache.
- Chỉ ra khác biệt giữa quyền merchant và quyền Super Admin.
- Chạy `npx vitest run tests/middleware.test.ts tests/pages/auth/login.page.test.tsx tests/components/admin/AdminAccessProvider.test.tsx`.

<a id="schedule-day-2"></a>
### Ngày 2 — Sản phẩm, storefront, giỏ, checkout

**Đọc:**

1. `src/app/(app)/admin/products/page.tsx`, `new/page.tsx`, `[identifier]/page.tsx`.
2. `src/features/admin/products/ProductFormLayout.tsx`, `ProductGeneralInfoSection.tsx`, `ProductFormSections.tsx`.
3. `src/features/admin/products/useProductForm.ts`, `useCreateProductSubmit.ts`, `useUpdateProductSubmit.ts`, `product-submit.ts`.
4. `src/lib/product-form-schema.ts`.
5. `src/app/(storefront)/[store]/page.tsx`, `products/[identifier]/page.tsx`.
6. `src/features/cart/queries.ts`, `src/features/checkout/CheckoutView.tsx`, `useCheckoutQuote.ts`, `useCheckoutSubmit.ts`.

**Tự kiểm tra:**

- Tự tìm nơi đăng ký trường “tên sản phẩm”, nơi validate, nơi tạo payload và nơi hiển thị lỗi.
- Giải thích `buy_session` khác `cart_session_id` ở đâu.
- Chạy `npx vitest run tests/pages/admin/products-new.page.test.tsx tests/pages/admin/products-detail.page.test.tsx tests/pages/storefront/checkout.page.test.tsx tests/features/checkout`.

<a id="schedule-day-3"></a>
### Ngày 3 — Thanh toán, Super Admin, Puck, thực hiện một thay đổi nhỏ

**Đọc:**

1. `src/features/checkout/payment/usePaymentStatus.ts`, `PaymentStatusContent.tsx`, `sepay-payment-token.ts`.
2. `src/app/(app)/superadmin/page.tsx`, `src/lib/superadmin/api.ts`, `src/lib/superadmin/contract.ts`, `src/features/superadmin/<miền>/`.
3. `src/app/(app)/admin/online-store/pages/page.tsx`, `[slug]/page.tsx`, `PageEditorLoader.tsx`, `src/page-builder/editor/PageEditor.tsx`, `usePageEditorDraft.ts`, `usePageEditorPublish.ts`.
4. `src/page-builder/config/puck.config.tsx`, `render.config.tsx`, `site-page-schema.ts`.

**Bài thực hành gợi ý (trong môi trường cô lập):**

- Chọn một trường đã có trong dữ liệu nhưng chưa hiện ở chi tiết đơn hoặc sản phẩm; thêm hiển thị và test.
- Hoặc thêm một block tĩnh nhỏ cho Puck: component + `puck.config.tsx` + `render.config.tsx` + `site-page-schema.ts`, rồi chạy test page-builder.
- Chạy lại `npx vitest run <test liên quan>`, `npx tsc --noEmit`, `npx eslint <file đã sửa>`, `git diff --check`.

**Điều cần giải thích được sau 3 ngày:**

- Vì sao `/admin` trên host shop bị chuyển về root.
- Vì sao storefront chỉ thấy nội dung đã xuất bản.
- Vì sao checkout không gửi token merchant.
- Vì sao optimistic mutation vẫn cần invalidate.
- Vì sao đổi shop phải xóa cache.

---

<a id="r12-changes"></a>
## 17. R12 đã thay đổi gì

### 17.1. Tổng hợp theo bước

| Bước | Kết quả | Bằng chứng |
|---|---|---|
| G0 | Kiểm kê 82 trang, host/rewrite, ứng viên C1–C11, baseline test/lint | [R12_G0.md](R12_G0.md) |
| G1 | Gộp `ProductPageHeader` vào `ProductFormLayout`; đưa nút lưu vào `ProductFormSections`; bỏ `ProductCoreFields`/`ProductFormActions`; hai trang gọi thẳng `ProductGeneralInfoSection` | 195/195 kiểm tra trình duyệt trên mỗi bản dựng; ảnh desktop/mobile. Nhật ký G1 trong [FRONTEND_SIMPLIFICATION_R12.md](FRONTEND_SIMPLIFICATION_R12.md). |
| G2 | Gộp hai truy vấn chi tiết trùng trong `useAdminOrders`; giữ khác biệt list/detail có chủ đích | [R12_G2.md](R12_G2.md) |
| G3 | Gộp query auth về `src/lib/auth-queries.ts`; xóa tệp `queries.ts` trong `src/features/auth`; giữ tách luật login/onboarding | [R12_G3.md](R12_G3.md) |
| G4 | Checkout dùng `formatVnd`, `cartSubtotal`, type `CartItemData` trực tiếp; giữ ranh giới quote/submit/payment | [R12_G4.md](R12_G4.md) |
| G5 | Gộp query Super Admin về `src/lib/superadmin-queries.ts`; xóa tệp `queries.ts` trong `src/features/superadmin` và helper chết | [R12_G5.md](R12_G5.md) |
| G6 | Bỏ 2 export chết trong `UnpublishedChanges.tsx`, `editor-preview-frame.tsx`; giữ ranh giới editor/renderer | Puck 4/4 kịch bản sau sửa trên SQLite cô lập, gồm kéo–thả, xuất bản, khôi phục và cách ly hai shop; 2 lỗi tối ưu ảnh demo localhost. Xem [R12_G6.md](R12_G6.md). |
| G7 | Chuyển 210 file test + 3 file support sang `tests/`; `vitest.config.mts` chỉ còn `tests/**` | 1.082 Vitest, `npx tsc --noEmit` và lint 0 lỗi/16 cảnh báo. Xem [R12_G7.md](R12_G7.md). |
| G8 | Tài liệu kiến trúc | `npm run build` mặc định thành công trên bản sao cô lập mới; manifest phủ 82 trang. Trạng thái: [FRONTEND_SIMPLIFICATION_R12.md](FRONTEND_SIMPLIFICATION_R12.md). |

### 17.2. Trước/sau đường đọc

| Luồng | Trước R12 (lịch sử) | Hiện tại |
|---|---|---|
| Thêm trường sản phẩm | page → `ProductGeneralInfoSection` → `ProductCoreFields` → `FormInput` | page → `ProductGeneralInfoSection` (đăng ký trường và lỗi tại đây) |
| Tìm nút lưu sản phẩm | page → `ProductFormSections` → `ProductFormActions` | `ProductFormSections` (nút lưu nằm cuối file) |
| Query auth | Module query auth cũ trong `src/features/auth` (tệp `queries.ts` đã xóa ở G3) → `lib/auth-queries.ts` | `src/lib/auth-queries.ts` trực tiếp |
| Query Super Admin | Module re-export cũ trong `src/features/superadmin` (tệp `queries.ts` đã xóa ở G5) → `lib/superadmin-queries.ts` | `src/lib/superadmin-queries.ts` trực tiếp |
| Chi tiết đơn trong danh sách | hai query gần giống nhau (`linkedOrderQuery` + `detailQuery`) | một `detailQuery` theo `openOrderId` |
| Định dạng tiền checkout | 5 nơi tự tạo formatter | `formatVnd` trong `checkout-helpers.ts` |
| Tổng tiền checkout | tự `reduce` trong `CheckoutView` | `cartSubtotal` dùng chung với giỏ |
| Vị trí test | cạnh nguồn trong `src/` | `tests/pages`, `tests/features`, `tests/components`, `tests/lib`, `tests/page-builder`, `tests/hooks`, `tests/middleware.test.ts` |

### 17.3. Usages, rủi ro và test của từng thay đổi

| Thay đổi | Đường đọc trước → sau | Nơi dùng | Rủi ro đã kiểm soát | Test |
|---|---|---|---|---|
| Gộp wrapper form sản phẩm (G1) | page → `ProductGeneralInfoSection` → `ProductCoreFields` → `ProductFormActions` **→** page → `ProductGeneralInfoSection` + `ProductFormSections` | 2 trang tạo/sửa sản phẩm | DOM/label đổi có thể làm test truy vấn theo role/label thất bại; giữ nguyên `id`, `aria`, thông báo lỗi | `tests/pages/admin/products-new.page.test.tsx`, `tests/pages/admin/products-detail.page.test.tsx`, `tests/features/admin/products/ProductFormLayout.test.tsx` |
| Dùng chung payload sản phẩm (G1) | hai hook tự dựng payload **→** cùng `buildProductRequestPayload` + `applyProductApiErrors` | `useCreateProductSubmit`, `useUpdateProductSubmit` | Khác biệt tạo/sửa (optimistic, ảnh biến thể, redirect) vẫn giữ; lỗi 422 map đúng dòng biến thể | `tests/lib/product-form-schema.test.ts`, page test; **chưa có test đơn vị trực tiếp cho hai hook submit** |
| Gộp query auth (G3) | `src/features/auth` (tệp `queries.ts`) re-export **→** `src/lib/auth-queries.ts` | `AdminAccessProvider`, `useStoreStatus`, onboarding page, `SuperAdminHeader` | Import/mock cũ, query key, `"use client"`; đã grep không còn import cũ | `tests/lib/auth-queries.test.tsx`, `tests/components/admin/AdminAccessProvider.test.tsx`, `tests/pages/onboarding.page.test.tsx` |
| Một query chi tiết đơn trong danh sách (G2) | hai query gần giống **→** một `detailQuery` theo `openOrderId` | Deep link `?orderId=`, dialog danh sách | Lỗi dòng đang chọn rò vào cảnh báo link; đã sửa bằng `linkedOrderRetryable`/`linkedOrderPending` | `tests/pages/admin/orders-list.page.test.tsx`, `tests/pages/admin/orders-detail.page.test.tsx` |
| Định dạng tiền và subtotal checkout (G4) | formatter cục bộ + `reduce` **→** `formatVnd` + `cartSubtotal` | `CheckoutView`, `CheckoutSummarySection`, `PaymentStatusContent`, `PendingPaymentPanel`, `SuccessContent`, `VNPayReturnContent` | Làm tròn/ký hiệu/hậu tố; cùng output nên không đổi số; giữ `parseVndAmount` cho input | `tests/pages/storefront/checkout*.page.test.tsx`, `tests/features/storefront/cart/cart-math.test.ts`, `tests/features/checkout/CheckoutSummarySection.test.tsx` |
| Gộp query Super Admin (G5) | `src/features/superadmin` (tệp `queries.ts`) re-export **→** `src/lib/superadmin-queries.ts` | Các list/detail Super Admin qua `src/lib/superadmin/api.ts` | Cache key/invalidation `["superadmin", resource]`; đã xóa helper không consumer | `tests/lib/superadmin-queries.test.tsx`, `tests/components/superadmin/SuperAdminAccess.test.tsx`, `tests/lib/superadmin/contract.test.ts` |
| Bỏ export chết Puck (G6) | `UnpublishedChanges` và `editor-preview-frame` còn export không consumer **→** bỏ export, giữ component thật | Editor Puck | Không đổi DOM/hành vi; chỉ bỏ `usePuck`/`useEffect` không dùng | `tests/page-builder/editor/UnpublishedChanges.test.tsx`, `tests/page-builder/editor/PageEditor.test.tsx`, `tests/page-builder/editor/PageEditor.layouts.test.tsx` |
| Chuyển Vitest sang `tests/` (G7) | test cạnh `src/` **→** `tests/pages`, `tests/features`, `tests/components`, `tests/hooks`, `tests/lib`, `tests/page-builder`, `tests/support` | Toàn bộ 210 file test + 3 file support | Alias `@/`, mock tương đối, setup, TypeScript, lint; đã đối chiếu 1.082 tên ca và trạng thái | `npm test`, `npx tsc --noEmit`, `npm run lint`; baseline trong [R12_G7.md](R12_G7.md) |

### 17.4. Phần giữ nguyên có chủ đích

- Route page mỏng trong `src/app/` vẫn là điểm vào URL; không gộp page vào feature.
- `ProductFormSection` giữ vì 3 section dùng chung.
- Ảnh và biến thể sản phẩm giữ riêng vì có trạng thái và luồng upload riêng.
- `useOrderDetail` và `useAdminOrders` giữ khác key/chiến lược cập nhật; C5 còn mở.
- Định dạng tiền ngoài checkout chưa gom toàn cục (C3).
- Hai bộ luật đích đến `adminDestination` và `resolveOnboarding` giữ tách (C6).
- Các query list Super Admin vẫn dùng `useSuperAdminList`/`useSuperadminListQuery`; chỉ bỏ lớp re-export.

### 17.5. Giới hạn và phạm vi đã xác minh

- **Phạm vi người học:** cả 7 đề bài đã được một phiên agent độc lập hoàn thành; chưa có người học thật onboarding hoặc đo tăng tốc, nên không suy rộng thành lợi ích thời gian.
- **Backend:** quyền, tenant và payment thực thi ở backend; tài liệu này mô tả phía frontend.
- **Phạm vi trình duyệt đã xác minh:** G1 có 195/195 kiểm tra mỗi bản dựng, kèm ảnh desktop/mobile; G6 có Puck 4/4 kịch bản trên SQLite cô lập, gồm kéo–thả, xuất bản, khôi phục và cách ly hai shop; 2 lỗi tối ưu ảnh demo localhost đã ghi nhận. Không mở rộng kết luận cho luồng khác.
- **Puck:** Vitest không mô phỏng drag; hành vi drag/publish/restore/tenant isolation nằm trong 4/4 kịch bản G6.
- **Test thiếu:** một số trang không có `page.test.tsx` trực tiếp (danh sách ở G0); các hook `useProductList`, `useCreateProductSubmit`, `useUpdateProductSubmit`, `useAdminOrders`, `useOrderDetail` chưa có test đơn vị trực tiếp.
- **Cache:** key list admin không chứa `tenantId`; cách ly dựa vào `switchStore` và `key={tenantId}`. Khi thêm màn hình mới phải kiểm tra lại.
- **Vị trí module query hiện tại:** `src/lib/auth-queries.ts` và `src/lib/superadmin-queries.ts`; không còn re-export trong feature.

<a id="evidence"></a>
### 17.6. Bằng chứng đã xác minh

- **7 đề bài:** một phiên agent độc lập đã hoàn thành cả 7; chưa có người học thật onboarding hoặc đo tăng tốc.
- **G1:** 195/195 kiểm tra trình duyệt trên mỗi bản dựng; ảnh desktop/mobile.
- **G6:** Puck 4/4 kịch bản sau sửa trên SQLite cô lập, gồm kéo–thả, xuất bản, khôi phục và cách ly hai shop; 2 lỗi tối ưu ảnh demo localhost.
- **G7:** 1.082 Vitest đạt; `npx tsc --noEmit` đạt; lint 0 lỗi, 16 cảnh báo.
- **G8:** `npm run build` mặc định thành công trên bản sao cô lập mới; manifest phủ 82 trang.
- **Trạng thái và nhật ký đầy đủ:** [FRONTEND_SIMPLIFICATION_R12.md](FRONTEND_SIMPLIFICATION_R12.md). Chỉ dùng các kết quả trên; không suy rộng thêm cho bộ mock hoặc luồng khác.

---

## 18. Sổ tay lỗi nhanh

| Hiện tượng | Bắt đầu ở | Kiểm tra |
|---|---|---|
| Vào URL ra sai màn hình | `src/middleware.ts` | Host, path, `NEXT_PUBLIC_ROOT_DOMAIN`, `NEXT_PUBLIC_PLATFORM_DOMAIN`. |
| Đã đăng nhập vẫn 401 | `src/lib/api.ts` | Token có đúng origin không; request có bị coi là `/checkout` không. |
| Đổi shop vẫn thấy dữ liệu shop cũ | `AdminAccessProvider.switchStore` | Cache đã bị xóa; key list có `tenantId` chưa. |
| Không thấy nút thao tác | `can(...)` hoặc `allowed_actions` | Quyền trả về có đúng chuỗi không; backend có trả action không. |
| Storefront trắng/không có nội dung | `site-pages-server.ts` | `BACKEND_API_URL`, `X-Tenant-Host`, bản đã xuất bản. |
| Checkout báo giá cũ | `useCheckoutQuote.ts` | `quote_stale`, `quote_expired`, coupon, giỏ đang đồng bộ. |
| Đơn không chuyển trạng thái | `useAdminOrders` / `useOrderDetail` | `allowed_actions`, lỗi 422/403, `isUpdating`. |
| Puck không lưu | `usePageEditorDraft.ts` | Schema invalid, 409 conflict, `saveState`. |
| Puck xuất bản không đổi storefront | `usePageEditorPublish.ts` + `site-pages-server.ts` | Đã publish chưa; storefront đọc bản published. |
| Test không chạy | `vitest.config.mts` | Test phải nằm trong `tests/**/*.test.{ts,tsx}`. |

---

## 19. Cách cập nhật tài liệu này

Khi R12 hoặc kiến trúc thay đổi:

1. Kiểm tra lại đường dẫn trong cây mã hiện tại, không chép từ tài liệu cũ.
2. Cập nhật bảng host/routing nếu `src/middleware.ts` đổi.
3. Cập nhật bảng query key nếu `src/lib/query-keys.ts` đổi.
4. Cập nhật đường đọc và test nếu file/hook được đổi tên hoặc chuyển chỗ.
5. Ghi rõ phần đã xác minh và giới hạn chưa đo, kèm bằng chứng.
6. Không dùng số dòng, số file hay tỷ lệ giảm code làm tiêu chí thành công.
7. Không tuyên bố đã đo được tăng tốc học; hoàn thành đề bài không thay thế onboarding của người học thật.

---

## 20. Tóm tắt một trang

- Host quyết định khu vực: root cho merchant/auth, platform cho Super Admin, shop cho storefront.
- `src/app/` là URL; `src/features/` là nghiệp vụ; `src/components/` là UI dùng chung; `src/lib/` là hạ tầng.
- Storefront SSR chỉ đọc dữ liệu đã xuất bản; editor làm việc với bản nháp.
- `api.ts` gắn token/tenant/host; `/checkout` khách không gửi token merchant.
- Merchant dùng `AdminAccessProvider.can`; platform dùng `SuperAdminAccess.can`; backend thực thi quyền.
- TanStack Query giữ cache theo key; optimistic mutation chỉ ghi danh sách sau khi API thành công; đổi shop phải xóa cache.
- Sản phẩm: page → form layout → general info/form sections → schema → payload → hook submit.
- Đơn hàng: danh sách optimistic, chi tiết theo `allowed_actions`, COD có chứng từ riêng.
- Checkout: giỏ → quote → submit có idempotency/quote token → payment/success.
- Puck: editor → draft debounce 1 giây → publish có `expected_version` → renderer đọc bản published.
- Test nằm trong `tests/`; chạy `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, `git diff --check`.
