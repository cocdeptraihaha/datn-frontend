# Super Admin Portal — Frontend Contract Map (A0–C5)

Nguồn hợp đồng: `backend/docs/sa-api.md`, `backend/routes/api.php`, `backend/config/platform_rbac.php`.
Mọi request đi qua `frontend/src/lib/api.ts` (Bearer token theo origin, `X-Tenant-Host`;
Merchant Admin gửi `X-Tenant-Id` theo cửa hàng đang chọn; **không** gửi
`X-Support-Session` hay mã phiên hỗ trợ sang origin khác). Response đọc qua
`unwrapData`/`unwrapList`/`unwrapMeta` trong envelope `{data, meta}`.

## Danh tính & phân quyền

- `UserResource` trả `is_super_admin`, `is_platform_user`, `platform_role`.
  Login route xét `is_platform_user || is_super_admin || platform_role`:
  - trên platform host vào `/superadmin` (kể cả `platform_viewer`, `platform_support`, ...);
  - trên root host token nền tảng bị xóa và chuyển sang platform login;
  - tài khoản cửa hàng trên platform host bị xóa token và chuyển về root login.
- `SuperAdminAccessProvider` đọc `GET /superadmin/access-context`; khi endpoint cũ trả 404,
  fallback `/auth/me` dùng `ROLE_PERMISSIONS` (bản sao `config/platform_rbac.php`) để khóa UI
  theo vai trò nền tảng. Backend vẫn là lớp quyết định cuối cùng.

## A0 · Bản đồ màn hình → API → quyền → dữ liệu → test

| Màn hình (route Next.js) | API chính | Quyền (backend key) | Dữ liệu chính | Test / bằng chứng |
|---|---|---|---|---|
| `/superadmin` Dashboard | `GET /superadmin/dashboard?extended=1&from&to` | `platform.view` | `metrics`, `period`, `subscription_status`, `growth`, `alerts`, `support`, `commerce`, `saas_revenue`, `data_quality` | `superadmin/page.test.tsx`; E2E smoke |
| `/superadmin/analytics` | `GET /superadmin/analytics?from&to`; `GET /superadmin/tenants/export?format=csv` | `platform.view`; export `tenants.view` | `kpis.*`, `partial_sources`, CSV + `X-Export-Partial/Rows` | build/typecheck |
| `/superadmin/tenants` | `GET/POST /superadmin/tenants`, `PUT /tenants/{id}/status`, `POST /tenants/{id}/subscription` | `tenants.view`, `tenants.manage` | tenant list, domains, owner, status + reason, create idempotency | `tenants/page.test.tsx`; E2E smoke (viewer ẩn write actions) |
| `/superadmin/tenants/[tenantId]` | `GET /tenants/{id}`, `PUT /status`, `POST /subscription`, `GET/POST /transfer-owner` | `tenants.view`, `tenants.manage` | detail + `meta.{stats,domains,status_history,subscriptions_history,feature_flags}` | build/typecheck |
| `/superadmin/users` / `[userId]` | `GET /users`, `GET /users/{id}`, `POST /verify-email`, `PUT /lock`, `POST /unlock`, `PUT /platform-role`, sessions, login attempts | `users.view`, `users.manage`, `roles.manage` | `memberships`, `sessions`, `platform_role`, `effective_platform_role`, lock fields | UI gating |
| `/superadmin/roles` | `GET /superadmin/roles` | `platform.view`; gán `roles.manage` | `roles[]`, permission catalog | read-only list |
| `/superadmin/domains` | `GET /domains`, `POST /tenants/{id}/domains`, verify/check-ssl/delete | `tenants.view`, `tenants.manage` | `kind`, `status`, token, DNS checks, SSL | build/typecheck |
| `/superadmin/plans` | `GET /plans?extended=1`, `POST/PUT/DELETE /plans` | `subscriptions.view`, `subscriptions.manage` | `trial_days`, `limits`, `features`, `subscriptions_count` | `plans/page.test.tsx` |
| `/superadmin/subscriptions` | `GET /subscriptions`, tenant history, renew/cancel/expire, assign | `subscriptions.view`, `subscriptions.manage` | status + expiry, history theo shop, idempotency key | build/typecheck |
| `/superadmin/invoices` | `GET/POST /invoices`, pay/refund, reconcile, `GET /invoices/{id}/payment-instructions` | `billing.view`, `billing.manage` | sandbox invoices, refund ≤ paid, reconcile totals/transactions/cases, VietQR instructions fail-closed | build/typecheck; E2E merchant instructions |
| `/superadmin/transactions` | `GET /transactions*`, `GET /billing/reconciliation`, `POST /billing/sepay-sandbox/events` | `billing.view`, `billing.manage` | payment/refund, redacted payload, reconciliation cases, sandbox gateway event outcome | `transactions/page.test.tsx`; `BillingOperationsSection.test.tsx` |
| `/superadmin/coupons` | `GET/POST/PUT/DELETE /coupons` | `billing.view`, `billing.manage` | `value`, `max_redemptions`, `starts_at`, `redeemed_count` | build/typecheck |
| `/superadmin/payments` | `GET /payment-monitoring`, `GET /payment-monitoring/{tenantId}` | `operations.view` | connection (không lộ secret), stats, reconciliation issues, webhook failures | build/typecheck |
| `/superadmin/templates` / `components` | templates + versions + components | `templates.view`, `templates.manage` | Puck data/version/publish/default, component enabled/premium | build/typecheck |
| `/superadmin/feature-flags` | `GET/POST/PUT/DELETE /feature-flags` | `flags.view`, `flags.manage` | `key`, `default_enabled`, `is_active` | build/typecheck |
| `/superadmin/support-tickets*` | `GET/POST /support-tickets*` | `tickets.view`, `tickets.manage` | ticket + messages, assign, close/reopen | build/typecheck |
| `/superadmin/announcements` | `GET/POST /announcements`, publish/revoke | `announcements.view`, `announcements.manage` | `audience_type`, `audience_ids`, `channel`, `scheduled_at` | build/typecheck |
| `/superadmin/resource-usage` | `GET /resources*`, `PUT /tenants/{id}/limits` | `operations.view`, `operations.manage` | usage/limits/exceeded | build/typecheck |
| `/superadmin/system-health` | `GET /system-health`, `POST /system-health/check` | `system.health.view` | metric `ok|missing|error`, alerts, `missing_sources` | build/typecheck |
| `/superadmin/audit-logs` | `GET /audit-logs*` | `audit.view` | append-only redacted changes/metadata | read-only |
| `/superadmin/security` | `GET /security/login-attempts` | `users.view` | attempts; sessions theo từng user | per-user sessions |
| `/superadmin/backups` | `GET/POST /backups`, `POST /{id}/restore-drill` | `backups.view`, `backups.manage` | drill chỉ với backup `completed`, report JSON | build/typecheck |
| `/superadmin/settings` | `GET/PUT /settings`, history/restore, test-email | `settings.view`, `settings.manage` | masked secrets, maintenance scopes | build/typecheck |
| `/superadmin/support-access` | `GET/POST /support-access`, `POST /{id}/end` | `support.access` | session list; link sang workspace nội bộ platform, không có query token | `support-access/page.test.tsx`; E2E smoke |
| `/superadmin/support-access/[sessionId]` | `GET /support-access/{id}/workspace`, `POST /{id}/end` | `support.access` (chủ phiên + phiên active) | `{tenant:{id,store_name,status}, products[{id,name}], orders[{id,status}], expires_at}`; hiển thị hạn, ẩn dữ liệu khi hết hạn/kết thúc | `support-access/[sessionId]/page.test.tsx`; E2E smoke |

## Merchant integrations

- **Auth/token cách ly origin**: platform token chỉ lưu platform origin; root login của tài khoản
  nền tảng xóa token trước khi chuyển sang platform; merchant token trên platform bị xóa và
  chuyển về root.
- **Support workspace trên platform origin**: `SupportAccessBanner`/workspace dùng token nền tảng,
  không tạo URL `?support_session=...` sang Merchant Admin, không gắn `X-Support-Session`.
  Trang workspace gọi `GET /superadmin/support-access/{id}/workspace`; nút “Thoát hỗ trợ” gọi
  endpoint `end`, hiển thị `expires_at`, tự ẩn dữ liệu khi hết hạn cục bộ.
- **Gói cước & thanh toán cửa hàng** (`/admin/subscription`):
  - `GET /admin/subscription` → gói hiệu lực của đúng shop (`X-Tenant-Id`).
  - `GET /subscription/plans`; `GET /subscription/invoices?tenant_id&status&page&per_page`.
  - Tạo hóa đơn: chỉ `POST /subscription/invoices` `{tenant_id, plan_id}` — không có ô nhập số tiền.
  - Chi tiết: `GET /subscription/invoices/{id}` hiển thị trạng thái, `payment_instructions` chỉ khi
    `payment_instructions_available=true` (fail-closed nếu thiếu cấu hình), `reconciliation` với
    tổng tiền/giao dịch/vụ đối soát; nút làm mới gọi lại chi tiết và danh sách.
  - Query key và tham số đều chứa `tenant_id`; panel được `key={tenantId}` để reset khi đổi shop,
    tránh lẫn dữ liệu cửa hàng cũ.
- **Storefront**:
  - `StoreHeader`/`StorefrontSuspensionBanner` đọc `tenant-info` `status/open_for_sales/notice`
    và lắng nghe sự kiện 423 `tenant_suspended` từ axios interceptor (`storefront-suspension.ts`).
  - `CartDrawer`, `/cart`, `/checkout` khóa thao tác giỏ/thanh toán khi shop tạm dừng, hiển thị
    thông báo + email hỗ trợ; checkout không tự gọi quote/submit khi `open_for_sales=false`.
  - 423 từ API hiển thị notice ngay cả khi trang đã tải trước khi shop bị tạm khóa.
- **Support Tickets / Announcements** (đã có từ trước): `/admin/support-tickets*`, `/admin/announcements`.

## Playwright smoke thật (dữ liệu cô lập)

- Cấu hình: `playwright.smoke.config.ts`; lệnh `npm run test:e2e:smoke`.
- Harness:
  - `scripts/e2e-smoke-backend.cjs` chạy `php artisan demo:seed` vào thư mục SQLite tạm
    (`os.tmpdir()/datn-smoke-*`), sau đó dựng Laragon Apache + mod_php trên port 18000 với cấu
    hình tạm và biến `PLATFORM_SAAS_BANK_*` sandbox giả lập. Không đọc/ghi DB thật, không gọi
    cổng thanh toán hay gửi mail ngoài.
  - `scripts/e2e-smoke-frontend.cjs` sao chép `src/public/config` sang workspace tạm và dùng
    junction `node_modules`, tránh khóa `.next/dev` của dev server đang chạy; Next dev chạy port 18350.
  - `scripts/e2e-smoke-watchdog.cjs` dọn tiến trình/thư mục tạm khi Playwright dừng launcher.
- Kịch bản `e2e-smoke/superadmin-smoke.spec.ts` (serial, disposable data):
  1. Superadmin thật đăng nhập platform → dashboard/tenants → tạo phiên hỗ trợ → mở workspace nội bộ
     (không `support_session`), kiểm tra tenant/sản phẩm/đơn/hạn → thoát phiên.
  2. Gán `platform_viewer` cho `no.shop` qua API có token superadmin → đăng nhập root bị chuyển sang
     platform và token root bị xóa → đăng nhập platform vào `/superadmin`, thấy badge “Chỉ đọc”,
     không thấy link `Truy cập hỗ trợ`/nút ghi trên tenants.
  3. Chủ Bếp Nhà đăng nhập root → `/admin/subscription` dùng dữ liệu shop thật, tạo hóa đơn theo gói
     (không nhập tiền), thấy hướng dẫn VietQR sandbox + đối soát + làm mới → superadmin tạm khóa
     Bếp Nhà → storefront hiển thị banner tạm dừng + email hỗ trợ.

## Quy ước UI khi API thiếu

- Lỗi 404/405/501 ở endpoint danh sách/singleton được nhận diện bởi `isApiUnavailable` và hiển thị
  “API chưa sẵn sàng” kèm endpoint dự kiến; không sinh dữ liệu giả.
- Mọi chặn ghi ở UI dựa trên permission backend (`PERMISSIONS` map key `config/platform_rbac.php`);
  middleware backend vẫn là lớp quyết định cuối cùng.
- Form lỗi 422 giữ nguyên dữ liệu đã nhập và map lỗi trường về đúng field.
- Payment instructions chỉ render khi backend trả `payment_instructions_available=true`; thiếu cấu
  hình trả thông báo fail-closed, không vẽ QR giả.

## Khoảng trống / giả định còn lại

1. **Test backend/DB thật**: phiên frontend chạy E2E smoke với SQLite demo cô lập; chưa chạy
   `composer test`, PostgreSQL cô lập, hay dữ liệu seed A/B/C theo phiếu nghiệm thu.
2. **Feature flags merchant**: `GET /api/admin/feature-flags` đã có backend nhưng chưa có ma trận
   PO chốt key nào khóa màn hình/nút nào ở Merchant Admin; API backend vẫn chặn cuối.
3. **Security sessions**: chỉ có phiên theo từng user (`/users/{id}/sessions`), chưa có endpoint
   tổng hợp toàn cục.
4. **Shop-status suspension notice**: `tenant-info`/`storefront-status` trả thông điệp chung và
   `support_email` (không trả lý do chi tiết); 423 có thể kèm `reason` và được banner hiển thị khi
   phát sinh lỗi ghi.
5. **Analytics/backup/CSV**: analytics không có chuỗi growth theo kỳ (dashboard extended mới có);
   drill chỉ bật với backup `completed`; CSV phụ thuộc header `X-Export-Partial/Rows`.
6. **A0 fixtures**: Playwright smoke dùng demo seed `bep-nha`/`goc-so`/`no.shop`; chưa tạo bộ seed
   riêng shop A/B/C + tenant pool + nhiều vai trò nền tảng trong backend.
