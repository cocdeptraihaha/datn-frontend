# Tenantify Frontend

Giao diện **Next.js** cho nền tảng thương mại điện tử đa tenant Tenantify.

Backend: [datn-backend](https://github.com/cocdeptraihaha/datn-backend)

## Công nghệ

- Next.js 16.3.3, React 19.2.8, TypeScript 5, Tailwind CSS 4 và Puck Editor.
- Dùng TanStack Query, React Hook Form và Zod cho dữ liệu và form.
- Kiểm thử bằng Vitest và Playwright; lint bằng ESLint.

## Vai trò và tên miền

| Vai trò | Local | Tên miền thật |
|---|---|---|
| Marketing, đăng ký merchant, Merchant Admin | `http://localhost:3000` | `https://tenantify.id.vn` |
| Super Admin | `http://platform.localhost:3000` | `https://platform.tenantify.id.vn` |
| Storefront, giỏ hàng, checkout, tài khoản khách | `http://<shop>.localhost:3000` | `https://<shop>.tenantify.id.vn` |

- Thay `<shop>` bằng tên shop đã đăng ký; `*.localhost` cần phân giải về loopback.
- Ở local, backend chạy tại `http://localhost:8000` và nhận tenant theo tên miền shop.

## Tính năng chính

- Storefront: trang Puck đã publish, catalog, tìm kiếm, giỏ hàng và tra cứu đơn.
- Checkout hỗ trợ COD hoặc SePay QR sandbox; khách đăng nhập bằng OTP email.
- Merchant Admin: catalog, đơn hàng, COD, tồn kho, đổi trả, khách hàng và nhân viên.
- Merchant Admin quản lý thiết kế Puck, gói cước, thông báo, hỗ trợ và cấu hình.
- Super Admin quản trị tenant, domain, người dùng, gói cước, hóa đơn, thanh toán và audit.

## Yêu cầu

- Node.js >= 20.9.0, npm và backend Tenantify chạy tại `http://localhost:8000`.
- Backend cần PostgreSQL + pgvector, tenant pool và dữ liệu shop đã tạo.
- Chromium Playwright cho E2E; điều kiện chi tiết ở mục Kiểm tra.

## Chạy local

```bash
cd frontend
npm ci
cp .env.example .env.local
```

Sửa `.env.local` cho Local (mặc định `.env.example` trỏ domain thật):

```dotenv
NEXT_PUBLIC_ROOT_DOMAIN=localhost
NEXT_PUBLIC_PLATFORM_DOMAIN=platform.localhost
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api
BACKEND_API_URL=http://localhost:8000/api
NEXT_PUBLIC_PROVINCES_API_BASE=https://provinces.open-api.vn/api/v2
```

- `NEXT_PUBLIC_API_BASE_URL` dùng cho trình duyệt; `BACKEND_API_URL` là URL tuyệt đối cho SSR.
- Chạy `npm run dev` rồi mở URL local theo bảng vai trò ở trên.

## Kiểm tra

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

- Không chạy `build` đồng thời với dev dùng chung `.next`.

### E2E hợp nhất

```bash
npm run test:e2e
```

- Chạy thật, cô lập bằng Apache và SQLite tạm; thanh toán QR được mô phỏng trong E2E.
- Cần sibling `../backend` có `vendor/autoload.php`; đặt `PHP_BIN` hoặc `APACHE_HTTPD_BIN` khi cần.
- Cần PHP có `php8apache2_4.dll`, Apache (mặc định Laragon) và Chromium Playwright.
- Điều hướng có timeout 60 giây, chờ DOM sẵn sàng rồi kiểm các điều kiện UI/API cụ thể; không chờ tài nguyên phụ không liên quan đến nghiệp vụ.

Nếu môi trường Windows làm reset hoặc treo kết nối HTTP từ Chromium tới localhost, có thể chạy chẩn đoán bằng bridge API loopback (PowerShell):

```powershell
$env:E2E_LOOPBACK_API_BRIDGE = "1"
npm run test:e2e
Remove-Item Env:E2E_LOOPBACK_API_BRIDGE
```

Chế độ này chỉ chạy với fixture SQLite tạm do `test:e2e` tạo, chuyển tiếp yêu cầu API qua Playwright tới đúng cổng PHP loopback, giữ phương thức, nội dung, header và phản hồi HTTP thực; không retry hay mô phỏng API nghiệp vụ. Kết quả kiểm thử giao diện và backend vẫn có giá trị trong phạm vi bridge, nhưng không thay thế kiểm chứng đường truyền API gốc từ Chromium, CORS/preflight trên mạng thật hoặc môi trường production. QR vẫn dùng mô phỏng như suite mặc định. Audit đính kèm từng ca chỉ ghi phương thức, đường dẫn, mã phản hồi và việc có header xác thực/cookie/CSRF, không ghi token hoặc giá trị cookie. Không dùng bridge cho URL hoặc dữ liệu production.

## Triển khai

- GitHub Actions build, lint và test frontend khi push `main` hoặc chạy thủ công.
- Deploy phát hành bản build qua PM2, kiểm tra healthcheck và tự rollback nếu lỗi.
- Playwright E2E không chạy trong workflow triển khai.
