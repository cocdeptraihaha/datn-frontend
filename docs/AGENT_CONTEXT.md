# AGENT_CONTEXT — Frontend handoff (2026-11-17)

Tài liệu bàn giao cho phiên làm việc tiếp theo. Tổng quan dự án nằm ở `../context.md`; hướng dẫn vận hành nằm ở `../README.md`.

## 0. Tóm tắt dự án & trạng thái tổng thể

> `../context.md` nằm ở root workspace, **không thuộc Git repo nào** và không được publish. Mục này là bản tóm tắt đầy đủ để agent remote đọc được từ repo.

### Workspace

- `backend/` và `frontend/` là **hai Git repo độc lập**; root `DATN/` không phải repo.
- Backend: Laravel 13, PostgreSQL schema-per-tenant (`stancl/tenancy`), Sanctum, Filament 3.
- Frontend: Next.js 16 App Router, React 19, TypeScript, Tailwind, Puck 0.24.
- Mô hình: SaaS thương mại điện tử đa tenant; mỗi store một schema PostgreSQL riêng.

### Host model hiện tại

- Root `localhost` / `<root-domain>`: marketing, merchant auth, tạo cửa hàng, `/admin`.
- `platform.localhost` / `platform.<root-domain>`: superadmin auth, `/superadmin`, Filament.
- `<shop>.localhost` / `<shop>.<root-domain>`: storefront và customer only.

### Tính năng đã hoàn thành

- Central auth Sanctum, tenant RBAC (`owner/admin/staff`), permission matrix.
- Catalog: sản phẩm, biến thể SKU, danh mục cây, thuộc tính EAV, media.
- Bán hàng: cart guest, checkout COD/VNPay, order, hủy/hoàn tồn.
- Kho: location, inventory level/reservation/movement, stock transfer; hoàn trả.
- Merchant ops: customer/CRM, review, discount, fulfillment, invoice, notification.
- Platform: tenant/domain, plan/subscription, superadmin API + Filament, app/webhook.
- Puck site pages: draft/publish/version/media hydration/6 trang mặc định.
- Tenant pool: pre-provision schema, claim khi tạo cửa hàng, worker bù pool.
- Store selector: `/admin/select-store` card UI, `X-Tenant-Id`, danh sách `stores` trong access-context.
- Public title fix: `published_title` không lộ draft title trước publish.

### Trạng thái kiểm thử gần nhất

- Backend: **70 tests / 364 assertions** pass (`php artisan test`, SQLite).
- Frontend: Vitest **19 tests**, `tsc --noEmit` pass, `next build` pass.
- Playwright mock: **5 pass / 2 skip**; real-backend E2E pass.
- PostgreSQL thật: `site-pages:verify-isolation` PASS; tenant `lshop` có 6 site page; pool có **3 tenant available**.
- Admin API root 200; admin API tenant/platform 404; superadmin API platform 200/root 404; public storefront API chỉ tenant host 200.

### Việc còn mở (tóm tắt)

- Autosave Puck draft có lúc 422 (nghi request rule `array:type,props,id` chặt hơn payload Puck).
- Frontend ProductGrid/CategoryGrid vẫn gọi public API trên root → 404; media picker gọi `/media` thay vì `/admin/media`.
- Chưa có UI đủ để test store selector thật vì `lshop` chỉ có 1 store.
- Off-peak pool đủ 10 chưa chạy thật; mới test unit/threshold.
- Production còn cần DNS/TLS wildcard, cấu hình API URL, Redis/cache dùng chung cho worker.

## 1. Git

- Branch: `main`
- HEAD: `e8926ea docs: clarify frontend route tree`
- Remote: đã push, `origin/main` = HEAD
- Working tree: sạch
- Repo này độc lập với `../backend` (Git repo riêng)

## 2. Đã hoàn thành gần đây

### Host separation

- Middleware `src/middleware.ts`:
  - Tenant `/admin`, `/auth` → root host.
  - Tenant/root `/superadmin` → platform host.
  - Platform `/admin`, `/auth/register`, `/auth/create-store` → root.
- Root host: marketing, auth merchant, create-store, `/admin`.
- Platform host: `/auth/login`, `/superadmin`.
- Tenant host: storefront/customer only.

### API client / auth

- `src/lib/api.ts`:
  - Base URL theo host hiện tại (`:8000`).
  - Gửi `X-Tenant-Id` cho `/admin/*` từ localStorage.
  - Bỏ token fragment/cross-origin.
  - Thêm `isPlatformHost`, `TENANT_ID_KEY`.
- Login host-aware: merchant login root, superadmin platform; multi-store → `/admin/select-store`.
- Create-store xong về root `/admin`.
- AdminHeader/Sidebar/OnlineStore dùng `AdminAccessProvider`.

### Store selector

- `GET /api/admin/access-context` trả `stores`.
- `/admin/select-store` hiển thị card: icon/màu role, tên store, domain, label “VAI TRÒ”, nút mũi tên, badge “Đang chọn”.
- Header link selector khi >1 store; chọn card cập nhật `tenant_id`, refresh context, về `/admin`.

### Puck

- Editor `/admin/online-store/pages`, `/admin/online-store/pages/[slug]`.
- Config/component block trong `src/page-builder/`.
- Autosave debounce, xử lý 409, publish.
- Public renderer dùng `published_data`.

## 3. Môi trường local (không commit)

`frontend/.env.local`:

```dotenv
NEXT_PUBLIC_ROOT_DOMAIN=localhost
NEXT_PUBLIC_PLATFORM_DOMAIN=platform.localhost
```

Server đã dừng, port 3000 DOWN. Backend cần chạy ở `:8000`.

## 4. Cách chạy lại để test

```bash
cd frontend
npm run dev -- --hostname 127.0.0.1
```

URL:

- Merchant admin/auth: http://localhost:3000
- Superadmin: http://platform.localhost:3000
- Storefront: http://lshop.localhost:3000
- API backend: http://localhost:8000

## 5. Kiểm thử

```bash
cd frontend
npx tsc --noEmit
npm run test
npm run build
npm run test:e2e
```

Kết quả gần nhất:

- `npx tsc --noEmit`: pass.
- Vitest: **19 tests** pass.
- `npm run build`: pass.
- Playwright mock: **5 pass / 2 skip** (có test store selector).
- Real E2E: pass với admin root + public About trên tenant host.

Real E2E cần:

```bash
E2E_REAL_TOKEN=<owner-token> \
E2E_REAL_CENTRAL_URL=http://localhost:3000 \
E2E_REAL_STORE_URL=http://lshop.localhost:3000 \
npm run test:e2e:real
```

## 6. Lỗi còn mở (từ console khi test UI)

### 6.1. ProductGrid/CategoryGrid gọi public API trên root → 404

- Log: `GET /api/products` 404, `GET /api/categories` 404.
- File:
  - `src/page-builder/components/ProductGrid.tsx:21` → `api.get("/products")`
  - `src/page-builder/components/CategoryGrid.tsx:26` → `api.get("/categories")`
- Nguyên nhân: admin chạy root host, public storefront API chỉ có trên tenant host.
- Cách sửa đề xuất:
  - Dùng `usePathname()` (hoặc prop mode) để biết đang ở editor admin.
  - Admin:
    - `GET /api/admin/products` trả paginator trực tiếp: đọc `res.data.data`.
    - `GET /api/admin/categories` trả paginator: đọc `res.data.data`.
  - Storefront giữ endpoint public `/products`, `/categories`.
  - Giữ response mapping hiện tại cho public.

### 6.2. Media picker gọi sai endpoint → 404

- Log: `GET /api/media` 404.
- File: `src/page-builder/config/puck.config.tsx:39` → `api.get("/media")`.
- Sửa thành `api.get("/admin/media")`; response paginator vẫn là `res.data.data`.
- Media picker chỉ dùng trong editor admin nên luôn dùng admin endpoint.

### 6.3. Autosave draft trả 422

- Log: `PUT /api/admin/site-pages/home/draft` 422.
- Đây là contract backend/frontend; backend đang nghi request rule `array:type,props,id` chặt hơn payload Puck.
- File liên quan backend: `app/Http/Requests/Tenant/SaveSitePageDraftRequest.php:23`.
- Bước làm:
  1. Bắt body thật từ editor (Network/intercept).
  2. Nếu có `readOnly` hoặc key phụ: phối hợp backend nới rule, vẫn allowlist `type`.
  3. Thêm test editor/autosave.

## 7. Log không phải lỗi

- `/api/auth/me` 401 trước login: bình thường.
- `/api/auth/login` 422: sai credentials.
- `/api/admin/access-context` 403: user không có membership với `tenant_id` đang chọn hoặc token cũ; kiểm tra localStorage `tenant_id`/`access_token`.

## 8. Ưu tiên phiên sau

1. Sửa ProductGrid/CategoryGrid endpoint theo host/mode.
2. Sửa media picker sang `/admin/media`.
3. Phối hợp backend sửa 422 autosave + test.
4. Kiểm tra store selector thật: user phải có ≥2 store; hiện `lshop` chỉ có 1.
5. Chạy lại tsc/Vitest/build/Playwright mock + real E2E sau khi sửa.
