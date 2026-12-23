# AGENT_CONTEXT — Frontend handoff (2026-11-17)

## 19/12/2026 · Bàn giao E2E sau R11

PO yêu cầu bàn giao vì hết usage. Đã dừng 3 phiên CommandCode, không chạy thêm. Frontend main có commit local `9a4b35f` R0–R11, chưa push. E2E đang sửa trên cây làm việc, chưa commit. Giữ nguyên WIP, không reset. Không đổi giao diện hoặc backend.

- Đã kiểm tra sau R11 ngày 19/12. `npm run test:e2e` 4/4, `npm run test:e2e:journey:mock` 2/2, `npm run test:e2e:journey:real` 1/1 (10 bước Apache + SQLite tạm, 3,8 phút), VPS chỉ đọc 1/1 trang đăng nhập. Chưa kiểm tra storefront VPS. Nhật ký local trong `%TEMP%/datn-r11-20261219-182122` gồm default-run.log, mock-run.log, real-journey-run.log, vpscheck.log.
- Đã kiểm tra tăng số lượng, dữ liệu báo giá, COD và QR. Sau đặt hàng kiểm tra không dùng lại mã giỏ cũ vì API có thể tạo mã mới. Runner có chế độ real/mock rõ ràng và kiểm tra URL VPS. Không dùng thông tin đăng nhập thật.
- Tiếp tục bằng việc đọc kết quả `frontend/e2e-artifacts/full-workflow/report/index.html`. Playwright riêng chạy cổng 18470/18471 lúc bàn giao, chưa xác nhận kết quả. Kiểm tra tiến trình và dọn thư mục tạm riêng sau khi kết thúc, cẩn thận junction vendor. Chỉ chạy lại workflow với E2E_JOURNEY_RUN_ROOT là thư mục tạm mới, tránh chế độ PostgreSQL dùng chung. Cần hoàn thiện lệnh chạy cô lập và cập nhật README.
- Còn xử lý log ECONNREFUSED từ SSR ở hai bộ mock bằng cách thử BACKEND_API_URL rỗng riêng cho mock, giữ NEXT_PUBLIC_API_BASE_URL. Cấu hình mặc định đang chỉ chọn cross-role-checkout. Rà phạm vi test mặc định, chạy lại hai bộ mock, TypeScript, lint và git diff --check trước khi commit riêng theo yêu cầu PO. Không tự push.

## 19/12/2026 · R11 sau R0–R10

Đọc mục R11 của [kế hoạch](FRONTEND_REFACTOR_PLAN.md) trước phụ lục lịch sử R0–R10. Cả 82 route được giữ, 14 file page đã thay đổi, các lời gọi API trực tiếp đã chuyển sang hook. Đợt cuối đạt 1.079 Vitest, TypeScript, production build và 2 journey mock. ESLint có 16 cảnh báo. [Ảnh so sánh R11](../e2e-artifacts/refactor-review/r11/index.html) ở máy local.

## 19/12/2026 · Refactor frontend R0–R10 (PO đã duyệt)

- PO đã duyệt R0–R10. Đọc [kế hoạch và bảng theo dõi 82 trang](FRONTEND_REFACTOR_PLAN.md) trước khi tiếp tục; bảng phụ lục ghi quyết định tách/giữ theo mã nguồn hiện tại, không phải kết quả QA.
- Cây làm việc đang chứa thay đổi refactor chưa commit: `src/features/**`, `src/hooks/`, `src/components/form/`, tách query (`src/lib/query-keys.ts`, `src/lib/query-results.ts`, `src/features/*/queries.ts`, `admin-queries.ts`, `auth-queries.ts`, `superadmin-queries.ts`) và tách PageEditor/route thành wrapper mỏng. `src/lib/queries.ts` cũ đã được thay bằng các module này.
- Giữ nguyên các thay đổi automation/E2E đang dở, gồm journey mock/real/VPS và cấu hình liên quan; không reset, stash hay ghi đè chúng. Kiểm tra `git status` trước khi giao việc tiếp theo.
- Nghiệm thu local đạt 1.030 Vitest, TypeScript, lint (16 cảnh báo), build, 2 journey mock. Lượt bổ sung đã so 164 cặp ảnh trên 82 route desktop/mobile, sửa thứ tự class nút trạng thái tenant và chạy lại 5 test liên quan. Xem mục 8 của kế hoạch về giới hạn và bằng chứng. Hướng dẫn cấu trúc mới, thêm field/feature, lệnh kiểm thử và quay lui nằm trong [README](../README.md).

Tài liệu bàn giao cho phiên làm việc tiếp theo. Tổng quan dự án nằm ở `../context.md`; hướng dẫn vận hành nằm ở `../README.md`.

## 19/12/2026 · Bàn giao sau tối ưu kiểm thử

Frontend main `212f6dc` đã push. Vitest 719 test đạt, TypeScript đạt, ESLint 0 lỗi và 16 cảnh báo. Đã dùng chung mock trong 21 file. VPS mode gọi https://api.tenantify.id.vn/api. Chờ hosting và DNS frontend root, platform, wildcard để nghiệm thu đăng nhập và các luồng Super Admin, Merchant, Staff, Customer.

## Mobile và tìm kiếm ngày 2026-12-18

- **Mobile (`f45d41b..c01e241`)**: rà soát và sửa điều hướng, thẻ sản phẩm/danh mục, banner, hero, giỏ hàng, checkout và 7 mẫu trang sản phẩm bằng lớp `max-sm:` có mục tiêu; giữ nguyên tablet/desktop, màu tenant, ghi đè Puck, hành vi và API. Chữ chính và input 16px, chữ phụ/nhãn 14px, badge phụ 12px; touch target tối thiểu 44px (ưu tiên 48px khi đủ chỗ); lưới giữ 2 cột ở 320px, không tràn ngang và không dùng ẩn overflow toàn cục. Giữ gutter trang 16px.
- **Tìm kiếm (`fd6697f`, `daedc96`, `835fa81`)**: `HeaderSearch` gọi endpoint sản phẩm sau debounce 400ms, bỏ hạn mức tải/lọc 50 sản phẩm phía client, hiển thị tối đa 8 gợi ý (kèm ảnh, giá, trạng thái còn hàng), có loading skeleton, empty/error, nút xem tất cả và bảo vệ kết quả cũ khi đổi từ khóa. Enter mặc định mở danh sách kết quả; `ArrowDown` bắt đầu ở kết quả đầu, `ArrowUp` ở kết quả cuối, Enter mở sản phẩm đã chọn; Escape/reopen/typing reset lựa chọn. `/collections/all?search=...` (cả fallback và Puck `CollectionListing`) đọc/ghi URL cho `search`, `sort` (`relevance` mặc định khi tìm; `price_asc`/`price_desc`), `page`; lọc danh mục theo slug bộ sưu tập, giữ từ khóa và sort khi đổi danh mục, hỗ trợ back/forward, hiển thị tổng kết quả và các trạng thái tải/trống/lỗi. `ProductSearch` của Puck dùng cùng endpoint từ xa trên storefront (debounce 400ms, chống phản hồi cũ), giữ `limit` merchant và giữ nguyên admin preview `/admin/products`.
- **Hợp đồng API**: `GET /api/products?search=...&category_id=...&sort=relevance|price_asc|price_desc&page=...&per_page=...` trả nguyên envelope phân trang `{ data, meta, ... }` hiện có; hành vi khi không có `search` giữ nguyên. Collection hiện giữ thêm tham số slug danh mục tương thích contract cũ. Frontend phụ thuộc backend hybrid search và backend phải lên trước; không thay đổi Docker AI, tunnel hay thông tin đăng nhập.
- **Kiểm chứng**: kiểm độc lập đạt **667/667 Vitest**, ESLint **56 file**, `tsc --noEmit` đạt. Chromium mô phỏng trên Apache và SQLite cô lập: 7 mẫu không tràn ngang tại 320, 360, 390, 430, 768 và 1440px; ô tìm kiếm mobile cao 48px, chữ 16px; Enter mặc định mở danh sách, chọn bằng mũi tên rồi Enter mở sản phẩm; tìm không dấu và back/forward đạt.
- **Giới hạn còn ghi nhận**: kết nối API local có lúc bị reset khi kiểm trình duyệt; Next Image chặn ảnh demo từ IP nội bộ nên ảnh demo được kiểm bằng đường dẫn trực tiếp trong browser test và giữ nguyên cấu hình bảo vệ ảnh của ứng dụng. Vault còn ghi lỗi bố cục preview điện thoại/tablet từ mốc `2a56fef` là chưa đóng.

## Chuẩn hóa form ngày 2026-12-04

- React Hook Form và Zod quản lý form ghi dữ liệu. Schema sản phẩm ở `src/lib/product-form-schema.ts`, schema Merchant ở `src/lib/merchant-form-schema.ts`, schema tài khoản và checkout ở `src/lib/auth-storefront-schema.ts`.
- Tạo và sửa sản phẩm dùng `useFieldArray` cho biến thể và thông số. Lỗi Laravel `422` được ánh xạ về đúng dòng còn hiển thị. Trang sửa tải theo shop và mã sản phẩm, bỏ phản hồi đến muộn từ shop trước. Luồng upload và API payload giữ nguyên.
- Checkout giữ báo giá và yêu cầu xác nhận lại khi giá đổi. Hai màn hình đơn dùng chung `CodEvidenceDialog` cho thu COD và ghi nhận shop đã nhận tiền. Puck kiểm dữ liệu tại điểm lưu và xuất bản qua `src/page-builder/site-page-schema.ts`, giữ lịch sử và dữ liệu đang sửa.
- Bản mã đã push lên `main` tại `4e4ac53` qua 17 commit theo chức năng. Kiểm chứng cục bộ: 320 Vitest, TypeScript và ESLint trên 65 file TypeScript thay đổi. Chưa chạy E2E với API thật cho đợt này. [Danh sách commit](https://github.com/cocdeptraihaha/datn-frontend/compare/ad8173c...4e4ac53).

## P0–P2 ngày 2026-12-04 — Checkout và Merchant Admin

- Checkout giỏ thường và Mua ngay lấy báo giá từ Laravel, hiển thị khoản giảm giá và tổng tiền đã tính. Khi server trả báo giá mới, khách thấy phần thay đổi và xác nhận lại trước khi tạo đơn. QR vẫn xác nhận thanh toán qua trạng thái từ backend.
- Merchant Admin dùng các thao tác được phép theo tenant và trạng thái đơn. Ghi riêng COD khách đã trả và shop đã nhận, có số tiền và mã chứng từ. Dashboard dùng số liệu bàn giao, thực thu, COD chờ chuyển và sandbox. Danh sách đối soát lọc theo shop.
- **Kiểm chứng cục bộ.** ESLint, TypeScript, **168 test Vitest** và build đạt. Chromium đã qua ca giá giỏ thường đổi từ 199.000 lên 398.000 ₫, ca Mua ngay đổi từ 219.000 lên 438.000 ₫, và ca hủy nhập chứng từ COD không phát sinh ghi tiền. Thử nghiệm dùng API Laravel và PostgreSQL cô lập qua bộ chuyển tiếp HTTP cục bộ, với dữ liệu địa chỉ mẫu.
- **Bàn giao.** P0–P2 đã được push lên frontend `main`. Luồng này dùng migration và API P0–P2 phía Laravel. Phí giao hàng giữ mức miễn phí hiện hành, hồ sơ thuế chưa cấu hình. Khi mở cùng workspace DATN, xem `DATN/docs/requirements/ke-hoach-nghiep-vu-p0-p2.md` để đối chiếu quy tắc và kết quả.

## NHẬT KÝ PHIÊN 2026-11-18

> Mục này lưu bàn giao ngày 18/11/2026. Đọc mục P0–P2 phía trên để biết kết quả nghiệp vụ ngày 04/12/2026.

### Đang ở bước nào

- Nhóm A: **A1, A2 xong phía frontend**; A3 do backend sửa; A4 (queue) đã đổi config nhưng chưa verify vì DB remote chặn IP.
- Việc tiếp theo: khi DB truy cập lại → verify queue/pool/store selector; sau đó C1/C2/D2.

### Đã làm trong phiên

1. **A1 — media picker: ĐÃ SỬA.**
   - `src/page-builder/config/puck.config.tsx`: `api.get("/media")` → `/admin/media`; export `mediaField`.
   - Test mới `src/page-builder/config/puck.config.test.tsx` (2 test: endpoint + lọc query).
2. **A2 — ProductGrid/CategoryGrid: ĐÃ SỬA.**
   - Dùng `usePathname()` để biết đang ở editor:
     - `/admin/...` → `GET /admin/products` (kèm `is_active=1`, `category_slug`) và `GET /admin/categories`, đọc `res.data.data`.
     - storefront giữ `GET /products`, `/categories`.
   - Test mới: `ProductGrid.test.tsx` (3), `CategoryGrid.test.tsx` (2).
3. **A3 — autosave 422**: backend đã nới rule (`zones`, `readOnly`, mảng rỗng); frontend không cần đổi.
4. Môi trường: `node_modules` từng thiếu `@puckeditor/core`, đã `npm install` (66 package); `package.json`/lock không đổi.

### Kết quả test

- Vitest **26/26 pass**, `tsc --noEmit` pass, `next build` pass.
- Backend: 74 tests / 379 assertions pass.

### Trạng thái git (chưa commit)

- HEAD `3f4a7db` = `origin/main`.
- Modified: `src/page-builder/components/ProductGrid.tsx`, `src/page-builder/components/CategoryGrid.tsx`, `src/page-builder/config/puck.config.tsx`.
- Untracked: `src/page-builder/components/ProductGrid.test.tsx`, `src/page-builder/components/CategoryGrid.test.tsx`, `src/page-builder/config/puck.config.test.tsx`.

### Blocker hiện tại

- PostgreSQL `<db-host>:5432` chặn IP hiện tại (`pg_hba.conf` no entry) → không chạy được backend/E2E real, không verify queue/pool/store selector.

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
- Bán hàng: cart guest, checkout COD/banking (SePay QR), order, hủy/hoàn tồn.
- Kho: location, inventory level/reservation/movement, stock transfer; hoàn trả.
- Merchant ops: customer/CRM, review, discount, fulfillment, invoice, notification.
- Platform: tenant/domain, plan/subscription, superadmin API + Filament, app/webhook.
- Puck site pages: draft/publish/version/media hydration/6 trang mặc định.
- Tenant pool: pre-provision schema, claim khi tạo cửa hàng, worker bù pool.
- Store selector: `/admin/select-store` card UI, `X-Tenant-Id`, danh sách `stores` trong access-context.
- Public title fix: `published_title` không lộ draft title trước publish.

### Trạng thái kiểm thử gần nhất

- Backend: **70 tests / 364 assertions** pass (`php artisan test`, SQLite).
- Frontend: Vitest **26 tests**, `tsc --noEmit` pass, `next build` pass — cập nhật 2026-11-18.
- Playwright mock: **5 pass / 2 skip**; real-backend E2E pass.
- PostgreSQL thật: `site-pages:verify-isolation` PASS; tenant `lshop` có 6 site page; pool có **3 tenant available**.
- Admin API root 200; admin API tenant/platform 404; superadmin API platform 200/root 404; public storefront API chỉ tenant host 200.

### Việc còn mở (tóm tắt)

- ~~Autosave Puck draft có lúc 422~~ → **đã sửa 2026-11-18** (backend nới rule).
- ~~ProductGrid/CategoryGrid gọi public API trên root; media picker gọi `/media`~~ → **đã sửa 2026-11-18**.
- Chưa có UI đủ để test store selector thật vì `lshop` chỉ có 1 store.
- Off-peak pool đủ 10 chưa chạy thật; mới test unit/threshold.
- Production còn cần DNS/TLS wildcard, cấu hình API URL, Redis/cache dùng chung cho worker.

## 1. Git

- Branch: `main`
- HEAD: `3f4a7db docs: include full project summary in frontend handoff` (= `origin/main`)
- Remote: đã push, `origin/main` = HEAD
- Working tree (2026-11-18): 3 file sửa + 3 file test mới, chưa commit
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

- `GET /api/admin/access-context` trả `{ data: { tenant, name, domain, role, permissions, stores } }`; đọc qua `unwrapData()`.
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
```

`NEXT_PUBLIC_PLATFORM_DOMAIN` không bắt buộc: code fallback về `platform.<root>`
(`platform.localhost`). Hiện `.env.local` chỉ có dòng ROOT_DOMAIN.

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

### 6.1. ProductGrid/CategoryGrid gọi public API trên root → 404 — ✅ ĐÃ SỬA 2026-11-18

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

### 6.2. Media picker gọi sai endpoint → 404 — ✅ ĐÃ SỬA 2026-11-18

- Log: `GET /api/media` 404.
- File: `src/page-builder/config/puck.config.tsx:39` → `api.get("/media")`.
- Sửa thành `api.get("/admin/media")`; response paginator vẫn là `res.data.data`.
- Media picker chỉ dùng trong editor admin nên luôn dùng admin endpoint.

### 6.3. Autosave draft trả 422 — ✅ ĐÃ SỬA 2026-11-18 (phía backend)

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

## 8. Ưu tiên phiên sau (cập nhật 2026-11-18)

1. Mở lại DB (whitelist IP hoặc SSH tunnel) → chạy backend thật.
2. Verify editor admin thật: media picker, ProductGrid/CategoryGrid, autosave.
3. Kiểm tra store selector thật: user phải có ≥2 store; hiện `lshop` chỉ có 1.
4. Chạy lại Playwright mock + real E2E; verify queue/pool phía backend.
5. Cập nhật handoff/dọn dẹp (C1/C2).
