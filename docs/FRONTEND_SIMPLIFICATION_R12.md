# R12 · Tinh gọn frontend để đọc hiểu trong 2–3 ngày

**Mốc đối chiếu** `9a4b35f` · **Trạng thái** PO đã duyệt triển khai G0–G8 ngày 19/12/2026 · **Hoàn tất G0–G8** · Chưa commit, push hoặc deploy.

Mục tiêu của R12 là giúp người mới tự tìm đúng chỗ sửa, giải thích được luồng dữ liệu và thực hiện một thay đổi nhỏ sau 2–3 ngày làm quen. Ưu tiên đọc liền mạch một nghiệp vụ. Giữ file dài nếu việc tách ra buộc người đọc phải mở thêm file để ghép lại cùng một ý.

Đọc [quy định frontend](../AGENTS.md), [kế hoạch R0–R11](FRONTEND_REFACTOR_PLAN.md) và [kiểm kê giao diện](REFACTOR_UI_INVENTORY.md) để hiểu mốc xuất phát. Các quyết định từng tách file là dữ liệu tham khảo. Không dùng số dòng, số file, số component hoặc tỷ lệ giảm code làm chỉ tiêu R12.

## 1. Quy tắc bắt buộc khi tiếp tục

1. Đọc nhật ký cuối tài liệu và đối chiếu Git ở `frontend/`. Xác định bước cuối đã nghiệm thu và phần đang làm dở. Giữ WIP, đặc biệt là Playwright. Không reset về mốc cũ.
2. Khi PO duyệt, Codex ghi phạm vi đã duyệt, giao CommandCode từng nhóm việc theo thứ tự G0 → G8. Mỗi brief phải ghi mã bước, đường dẫn được sửa, nhiệm vụ đọc hiểu cần cải thiện, hành vi cần giữ, lệnh kiểm tra và phần loại trừ. Codex kiểm tra độc lập diff và bằng chứng. Nếu worker bị chặn, báo PO theo quy định dự án.
3. Trước mỗi thay đổi, chỉ ra người đọc đang vướng ở đâu. Ghi quyết định giữ, gom, chuyển hoặc bỏ kèm lý do. Nếu không tìm thấy lợi ích cụ thể, giữ nguyên và ghi nhận đã rà soát.
4. Chỉ đánh dấu hoàn thành sau khi worker tự review, sửa lỗi, chạy lại kiểm tra và Codex xác nhận. Khi thiếu bằng chứng, ghi **Chưa xác minh**. Nếu thất bại, dừng mở rộng, xử lý trong phạm vi bước hiện tại rồi kiểm tra lại.
5. **Chặn G2 cho tới khi G1 chứng minh được lợi ích đọc hiểu.** Nếu thí điểm chưa đạt, điều chỉnh trong G1. Sau khi đạt, tiếp tục trong phạm vi PO đã duyệt. Thay đổi phạm vi, thứ tự, rủi ro hoặc tiêu chí nghiệm thu phải ghi lý do, tác động và quyết định của PO trước khi áp dụng. Không tự nới tiêu chí.
6. Không tự commit, push hay deploy. Khi có yêu cầu commit, tách theo mục đích để có thể hoàn tác từng phần.

## 2. Cấu trúc cần giữ

| Khi cần tìm | Bắt đầu ở | Quy tắc |
|---|---|---|
| URL, layout, metadata, SSR | `src/app/` | Trang đơn giản được phép giữ JSX và logic gắn trực tiếp với trang. Tránh tạo thêm file chỉ để trả về một component. |
| Một chức năng | `src/features/<miền>/` | Đặt màn hình, logic, form, validation và kiểu dữ liệu chuyên biệt gần nhau. Chỉ tạo file thực sự cần. |
| UI dùng chung | `src/components/` | Giữ UI nền, form, bố cục admin, storefront và provider có nhiều nơi dùng. |
| Logic React dùng chung | `src/hooks/` | Ví dụ `useDebouncedValue`. Hook chuyên biệt như `useCheckoutSubmit` ở lại feature. |
| Giao tiếp API và tiện ích chung | `src/lib/` | Giữ Axios, xử lý phản hồi, định dạng và công cụ cache dùng chung. |
| Dựng trang | `src/page-builder/` | Giữ ranh giới giữa editor, cấu hình block, xuất bản và renderer. |
| Phân luồng tên miền | `src/middleware.ts` | Giữ hành vi trên host gốc, platform và tenant. |
| Kiểm thử | `tests/` và các suite Playwright hiện hữu | G7 tổ chức Vitest theo nghiệp vụ. Playwright được quản lý riêng. |

Không tạo thêm các tầng `core/`, `shared/`, repository, use case hoặc bộ CRUD tổng quát chỉ để đồng bộ cấu trúc. Không áp một cây thư mục mẫu cho mọi feature.

**Cách quyết định.** Xem tất cả nơi sử dụng trước khi gom. Ưu tiên gom wrapper chỉ chuyển props và logic thường phải sửa cùng nhau. Giữ riêng phần có vòng đời, trạng thái, hợp đồng, ranh giới server/client hoặc rủi ro độc lập. Một nơi sử dụng chỉ là dấu hiệu để rà soát. Không sao chép logic dùng chung để giảm số lần mở file.

## 3. Các giai đoạn và điều kiện chuyển bước

### G0 · Kiểm kê trước khi sửa

- [x] Ghi SHA thực tế, Git status, thay đổi ngoài R12 và kết quả kiểm tra nền. Tách lỗi có sẵn khỏi lỗi do R12.
- [x] Đối chiếu 82 trang ở mốc R11 theo đường dẫn thực tế. Lập bảng route → màn hình → nơi quản lý dữ liệu → API → test. Ghi rõ route động và host.
- [x] Tìm wrapper chuyển tiếp, hook đơn giản, logic trùng và file nghiệp vụ nằm rải rác. Với mỗi ứng viên ghi nơi sử dụng, vấn đề đọc hiểu, đề xuất, rủi ro và test bảo vệ.
- [x] Đo trước các nhiệm vụ ở mục 4. Ghi lại đường đọc thật của cả tạo và sửa sản phẩm. Kiểm kê Vitest, E2E và bằng chứng UI theo đúng phiên bản đang kiểm tra.

**Đầu ra** gồm bản đồ luồng, bảng quyết định và mốc kiểm tra có thể lặp lại. G0 chỉ khảo sát và lập tài liệu.

### G1 · Thí điểm tạo và sửa sản phẩm

Đọc hai đường vào `src/app/(app)/admin/products/new/page.tsx` và `src/app/(app)/admin/products/[identifier]/page.tsx`. Theo dõi tiếp trong `src/features/admin/products/`. Đường đọc mong muốn cho một trường cơ bản là từ trang đến form, validation, dữ liệu gửi đi và API. Người đọc chỉ cần mở xử lý ảnh hoặc biến thể khi nhiệm vụ liên quan.

| Nhóm cần xem | Quyết định cần kiểm chứng |
|---|---|
| `ProductFormLayout`, `ProductFormSection`, `ProductFormSections`, `ProductFormActions`, `ProductPageHeader` | Có thể đọc bố cục và nút lưu trong cùng một form mà vẫn dùng chung tạo/sửa không? |
| `ProductCoreFields`, `ProductGeneralInfoSection` | Có thể tìm một trường và cách hiển thị lỗi tại một nơi không? |
| `ProductVariantsSection`, `ProductVariantRow`, ảnh và thông số | Giữ riêng phần có tương tác phức tạp. Kiểm tra ảnh cũ, ảnh mới, SKU và tổ hợp thuộc tính. |
| `useCreateProductSubmit`, `useUpdateProductSubmit`, `product-submit.ts` | Dùng chung phần chuẩn bị payload tương đương. Giữ rõ khác biệt tạo/sửa và lỗi trả về. |
| `useProductList`, `ProductListTable` | Theo dõi lọc, phân trang, cập nhật lạc quan và khôi phục khi lỗi. Chỉ gom nếu đọc dễ hơn. |
| `src/lib/admin-products.ts`, `src/lib/product-form-schema.ts` | Kiểm tra consumer trước khi chuyển. Không tạo vòng phụ thuộc. |

- [x] Ghi diff và đường đọc trước/sau cho cùng nhiệm vụ. Người review độc lập tìm được nơi sửa trường, schema, payload và API của cả tạo lẫn sửa mà không cần tác giả chỉ file.
- [x] Chỉ ra ít nhất một vướng mắc từ G0 đã biến mất và kiểm tra không phát sinh đường vòng ở luồng còn lại. Đối chiếu UI, lỗi từng trường, dữ liệu khi gửi lỗi, quyền, ảnh, biến thể và request.
- [x] Codex ghi kết luận **Đạt** hoặc **Cần làm lại** cùng bằng chứng vào nhật ký. Chỉ kết luận Đạt khi đáp ứng cả hai mục trên và kiểm tra kỹ thuật ở mục 5.

### G2 · Merchant Admin

- [x] Rà lần lượt danh mục, sản phẩm, đơn hàng, khách hàng, nhân viên và quyền, thanh toán và đối soát, cấu hình, dashboard, quản trị nội dung.
- [x] Đối chiếu `lib/admin-list-mutations.ts`, `lib/admin-queries.ts` với `features/admin/queries.ts` trong `src/`. Giữ cache, phân trang, đổi shop, quyền theo membership, rollback và invalidation.
- [x] Kiểm chứng người đã đọc sản phẩm có thể tự lần theo một thao tác đơn hàng và một thao tác nhân viên. Ghi kết quả riêng từng nhóm.

### G3 · Auth, onboarding và subscription

- [x] Lần theo đăng nhập, xác định đích đến, chọn shop, dùng thử, chọn gói, tạo shop và gia hạn. Đối chiếu các module query auth cùng consumer.
- [x] Gom logic wizard liên quan, giữ các bước phức tạp độc lập. Kiểm tra đăng nhập lại, reload, đăng xuất, quyền từng shop và tách phiên platform, merchant, customer.

### G4 · Storefront, giỏ hàng và thanh toán

- [x] Theo dõi host → catalog → giỏ → báo giá → gửi đơn → kết quả. Đọc từ `features/checkout/CheckoutView.tsx`. Phân biệt phần do server tải với phần chạy trên trình duyệt.
- [x] Giữ ranh giới giữa `useCheckoutQuote`, `useCheckoutSubmit` và theo dõi thanh toán. Kiểm tra khách vãng lai, OTP, COD, QR mô phỏng, chống tạo đơn trùng, chuyển phiên giỏ và cách ly shop. Không thay đổi hợp đồng thanh toán.

### G5 · Super Admin

- [x] Rà shop, người dùng, gói, hóa đơn, ứng dụng, hỗ trợ và quyền platform. Tận dụng bảng, bộ lọc và form hiện có khi hành vi tương đương.
- [x] Lần theo một thao tác có quyền và một trường hợp bị từ chối. Kiểm tra lọc, phân trang và phạm vi token trên host platform.

### G6 · Puck Page Builder

- [x] Vẽ đường đọc editor → block → lưu nháp → xuất bản → renderer. Chỉ đổi vị trí file khi xác định được trở ngại cụ thể.
- [x] Kiểm tra kéo thả, preview, tải lại bản nháp, xuất bản, khôi phục phiên bản, dữ liệu đã xuất bản trước R12 và cách ly hai shop. Giữ định dạng dữ liệu cũ.

### G7 · Gom Vitest

- [x] Đối chiếu 48 file `page.test.tsx` ở mốc lập kế hoạch. Chuyển trước sang `tests/pages/` theo miền. Phân biệt danh sách, tạo, sửa và route động để tránh trùng tên.
- [x] Chuyển các nhóm còn lại theo đợt sang `tests/features/`, `tests/components/`, `tests/hooks/`, `tests/lib/`, `tests/page-builder/` và `tests/support/`. Tạo bảng đường dẫn cũ → mới, xử lý cả test ngoài các nhóm này.
- [x] Cập nhật `vitest.config.mts` để nhận cả hai vị trí trong lúc chuyển. Rà alias, mock tương đối, setup, TypeScript, lint và lệnh CI. Chỉ bỏ đường dẫn cũ sau khi xác nhận không còn test ở đó.
- [x] Đối chiếu tên ca, phạm vi assertion, skip và kết quả trước/sau. Không xóa test để giảm số lượng. Không sửa chồng lên công việc Playwright, Selenium hay runner E2E.

### G8 · Tài liệu và nghiệm thu

- [x] Hoàn thiện `docs/FRONTEND_ARCHITECTURE.md` từ bản đồ G0. Mỗi luồng phải có đường dẫn thật, tên hàm, sơ đồ, điểm bắt đầu debug và cách kiểm tra.
- [x] Bao gồm routing, SSR, vòng đời request, tenant, xác thực, quyền, TanStack Query, CRUD sản phẩm, đơn hàng, checkout, thanh toán, Puck, thêm một chức năng và chạy test.
- [x] Kiểm tra lại toàn bộ mục 4–5. Tổng kết điểm đã cải thiện, phần giữ nguyên, giới hạn chưa xác minh và bằng chứng. Không tuyên bố người mới đã học được trong 2–3 ngày nếu chưa có người đọc thử.

## 4. Đo khả năng đọc hiểu

Dùng cùng đề bài và điểm xuất phát ở G0 và sau khi sửa. Người kiểm tra tự lần từ URL, không xem đáp án trước. Ghi thời gian tìm đúng vị trí, những file mở chỉ để chuyển tiếp, chỗ phải quay lại và câu trả lời có đúng với code hay không. Thời gian và số bước giúp giải thích vướng mắc, không thay thế việc hiểu đúng luồng.

| Đề bài | Người đọc cần chỉ ra được |
|---|---|
| Thêm trường sản phẩm | UI tạo/sửa, validation, payload, endpoint và lỗi API |
| Sửa đăng nhập | Form, token, redirect và nhánh chọn shop |
| Sửa cách hiển thị giá | Nguồn dữ liệu, format và nơi render |
| Sửa checkout | Phiên giỏ, báo giá, gửi đơn và kết quả |
| Kiểm tra quyền | Shop hiện tại, membership, quyền UI và nơi API thực thi quyền |
| Chuyển trạng thái đơn | Nút thao tác, mutation, cập nhật dữ liệu và xử lý lỗi |
| Sửa trang cửa hàng | Bản nháp, dữ liệu xuất bản và renderer theo tenant |

**Lộ trình đọc thử**

Ngày 1 học route, host, layout, API, đăng nhập và phân quyền. Ngày 2 lần theo CRUD sản phẩm, storefront, giỏ và checkout. Ngày 3 đọc thanh toán, Super Admin, Puck rồi tự mô tả hoặc thực hiện trong môi trường cô lập một thay đổi nhỏ và chọn test tương ứng.

## 5. Kiểm tra kỹ thuật

- **Từng nhóm** chạy Vitest liên quan, kiểm tra TypeScript, lint phần sửa, `git diff --check` và kiểm tra hành vi liên quan. Khi đổi giao diện nội bộ, đối chiếu desktop và mobile cùng dữ liệu, viewport và trạng thái với mốc G0. Kiểm tra cả file mới chưa được Git theo dõi.
- **Toàn đợt** chạy từ `frontend/` với `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`. Kiểm tra lại danh sách route, các luồng bị ảnh hưởng và đối chiếu UI desktop/mobile. Không thay đổi giao diện, backend, DB, hợp đồng API, phân quyền hay dữ liệu đã lưu.
- **E2E** xác minh lệnh và đích chạy trong `package.json` cùng runner hiện hành. Chọn Mock, Journey, Smoke, Puck hoặc Performance theo phạm vi. Chỉ chạy tác vụ ghi dữ liệu trên môi trường cô lập. Không dùng PostgreSQL chung, thông tin thật hoặc dịch vụ thanh toán thật. Ghi rõ mock, backend cô lập, skip và phần chưa chạy.

## 6. Nhật ký bắt buộc

Ghi ngay sau từng nhóm. Không thay kết quả thực tế bằng dự kiến. Khi bị chặn, ghi rõ lý do và bước tiếp tục. Đồng bộ kết quả đã xác minh vào vault theo quy trình DATN.

| Bước | Trạng thái | Bằng chứng và quyết định |
|---|---|---|
| G0 · Kiểm kê | Đạt | 19/12/2026 · HEAD `9a4b35f`, main đi trước origin/main 1 commit. [Kiểm kê](R12_G0.md), kết quả lint và đo độc lập bên dưới. Giữ nguyên WIP E2E và tài liệu. |
| G1 · Sản phẩm | Đạt | C1 · Đã đối chiếu SHA-256 của 878 file trước G1, đọc độc lập và kiểm tra trình duyệt bên dưới. |
| G2 · Merchant Admin | Đạt | [Rà soát Merchant Admin](R12_G2.md). Phiên đọc G1 tự lần được đổi trạng thái đơn và mời nhân viên. Gộp truy vấn đơn, sửa lỗi hiển thị thử lại khi mã sai sau review. 13 ca đơn hàng, 40 ca query đạt. Codex chạy lại 29 ca liên quan, TypeScript và kiểm tra diff đạt. Không đổi markup, chưa chạy E2E riêng. |
| G3 · Auth | Đạt | [Auth](R12_G3.md). Bỏ lớp chuyển tiếp sang lib/auth-queries, giữ riêng logic chuyển host và các bước wizard. Worker kiểm 168 ca, Codex chạy lại 126 ca và rà import. TypeScript, lint và diff đạt. Chưa chạy trình duyệt riêng. |
| G4 · Storefront | Đạt | [Checkout](R12_G4.md). 6 file nguồn dùng chung formatVnd, cartSubtotal và type trực tiếp. Codex kiểm định dạng, 295 ca Vitest và TypeScript đạt. Không đổi markup, chưa thử thanh toán thật. |
| G5 · Super Admin | Đạt | [Super Admin](R12_G5.md). Gom module query, bỏ useSuperAdminRefresh không có consumer. 64 ca worker và 74 ca Codex đạt. TypeScript, lint, diff đạt. Quyền và host được đối chiếu ở frontend, chưa kiểm tra backend thật. |
| G6 · Puck | Đạt | [Puck](R12_G6.md). Bỏ hai export không có nơi gọi. Vitest 253 + 114 ca, TypeScript, lint, diff đạt. Chạy lại Puck 4/4 trên SQLite tạm sau sửa, xem %TEMP%/datn-r12-g6-final-20261219-214116/run.log. Hai ảnh demo localhost bị Next Image chặn, 100 cảnh báo usePuck. Chưa xác minh hai ảnh. |
| G7 · Vitest | Đạt | [Bản đồ 213 file](R12_G7.md). Đã di chuyển 210 file Vitest và 3 file hỗ trợ. Codex đối chiếu 1.082 tên ca và trạng thái, 4.465 lần gọi expect, không lệch. TypeScript, lint và diff đạt. |
| G8 · Nghiệm thu | Đạt kiểm tra kỹ thuật | [Hướng dẫn kiến trúc](FRONTEND_ARCHITECTURE.md). Xem kết quả và giới hạn bên dưới. |

### 19/12/2026 · G0 · Kiểm tra độc lập trước khi sửa mã

- `npm test` đạt 1.079/1.079 ca, 210/210 file. `npx tsc --noEmit` đạt. `git diff --check` chỉ cảnh báo CRLF ở các file Playwright đã sửa trước R12.
- `npm run lint` thất bại với 133 lỗi và 2.838 cảnh báo. Đối chiếu ESLint JSON cho thấy cả 133 lỗi thuộc bốn file JavaScript do Playwright tạo trong `e2e-artifacts/journey-real/report/trace/`.
- Chạy chẩn đoán `npm run lint -- --ignore-pattern "e2e-artifacts/**"` còn 0 lỗi, 16 cảnh báo. PO duyệt ngoại lệ G0 ngày 19/12/2026 để thêm riêng `e2e-artifacts/**` vào `globalIgnores` trong `eslint.config.mjs`. Giữ nguyên báo cáo, mã nguồn và test. Cần chạy lại lệnh chính thức.

- Sau khi sửa đúng một dòng cấu hình, CommandCode và Codex chạy lại `npm run lint` đạt 0 lỗi, 16 cảnh báo (14 trong Selenium venv, 2 trong Page Builder). Đối chiếu đường dẫn và SHA-256 của 3.556 file báo cáo không có thay đổi.
- [Bảng kiểm kê G0](R12_G0.md) có 11 ứng viên. Sau khi yêu cầu bổ sung đường dẫn đầy đủ và tách URL công khai khỏi rewrite, Codex đối chiếu 82 dòng với Git, mỗi trang xuất hiện đúng một lần.

#### Đo độc lập tại G0

CommandCode dùng phiên mới, lần từ URL trong `frontend/src`, không xem bảng kiểm kê hoặc đáp án. Thời gian theo đồng hồ máy ngày 19/12/2026, gồm cả thao tác công cụ. Đây là mốc kỹ thuật của agent. Thời gian của người mới vẫn chưa xác minh.

| Nhiệm vụ | Giờ bắt đầu – kết thúc | Kết quả và giới hạn |
|---|---|---|
| Trường tên trên hai form sản phẩm | 20:13:23–20:14:08 | 45 giây. Qua `ProductGeneralInfoSection` mới tới `ProductCoreFields`, rồi lần từ `useProductForm` tới schema, payload, POST/PUT và `applyProductApiErrors`. Phải đọc lại vì glob hiểu nhầm `[identifier]`. |
| Đăng nhập | 20:14:11–20:14:43 | 32 giây. Từ `LoginForm` tới token, `adminDestination`, membership và đối chiếu shop với `/auth/me`. |
| Giá | 20:14:46–20:15:07 | 21 giây. Kiểm tra thêm ngữ cảnh giá của `ProductLayoutProvider` và route động. |
| Checkout | 20:15:10–20:15:31 | 21 giây. Từ `CheckoutView` tới phiên giỏ, báo giá, gửi đơn, kết quả và khóa chống gửi trùng. |
| Quyền | 20:15:34–20:15:56 | 22 giây. Từ `StaffPage` tới `useStaff`, membership và request. Chưa xác minh thực thi phía backend. |
| Trạng thái đơn | 20:16:05–20:16:34 | 29 giây. Kiểm tra danh sách, chi tiết và chặn thao tác trùng trong `useAdminListMutation`. |
| Trang cửa hàng | 20:16:37–20:17:16 | Từ `PageEditorLoader` tới editor, nháp, xuất bản và renderer. Phiên bị ngắt do giới hạn lượt rồi tiếp tục, không dùng thời gian này để so sánh. |

### 19/12/2026 · G1 · Đánh giá thí điểm sản phẩm

- Cả hai trang `admin/products/new` và `admin/products/[identifier]` trước đây đi qua `ProductGeneralInfoSection` để tới `ProductCoreFields`. Nay trang gọi thẳng `ProductGeneralInfoSection` chứa `register("name")` và `errors.name?.message`. Đã gom tiêu đề vào `ProductFormLayout` và nút lưu vào `ProductFormSections`. Test layout giữ kiểm tra liên kết, tiêu đề, mô tả và kiểm tra thêm form.
- Giữ `ProductFormSection` vì có nhiều nơi dùng. Giữ riêng ảnh và biến thể vì có trạng thái và thao tác riêng. Tạo và sửa đã dùng chung `buildProductRequestPayload`, còn cách tải ảnh và gửi request khác nhau. Giữ nguyên schema, danh sách, cache và rollback vì chưa thấy lợi ích khi gom vào form.
- Phiên độc lập không xem đáp án (20:26:12–20:27:58) tìm đúng UI cả hai trang, `useProductForm` → `productFormSchema` (trim, bắt buộc, tối đa 255), payload, POST `/admin/products`, GET theo identifier, PUT theo id và `applyProductApiErrors` → `setError`. Cả hai đường đọc đều bỏ được một bước chuyển tiếp. Mất 106 giây so với 45 giây, có đọc thêm xử lý hiển thị lỗi và ảnh. Không có bằng chứng giảm thời gian.
- Codex chạy lại 70 ca liên quan và toàn bộ 1.079 ca Vitest, TypeScript, lint (16 cảnh báo, 0 lỗi) và kiểm tra diff. Đối chiếu mã hai trang và hook cho thấy điều kiện quyền, vị trí ảnh và cách xử lý ảnh cũ/mới không thay đổi. Vitest kiểm tra SKU trùng, ID biến thể và lỗi theo dòng. Chưa chạy tải ảnh thật hoặc thử mọi vai trò trên trình duyệt.
- Hai bản Next.js trong môi trường tạm với webpack và font cục bộ, Chromium, API mô phỏng. Mỗi bản đạt 195/195 kiểm tra gồm trạng thái ban đầu, lỗi validation, request, giữ dữ liệu và focus khi trả 422 trên desktop/mobile. Không có request ngoài hay API chưa mock. Log 422 do chủ động mô phỏng. Bằng chứng tạm tại `%TEMP%/datn-r12-g1-ui-20261219-203609/`, xem `comparison.json` và `comparison-g0-g1rerun.json`. Lần đầu 10/12 ảnh khớp từng pixel, hai ảnh lệch 5 và 33 pixel với chênh lệch tối đa 1/255. Lần lặp khớp cả hai ảnh này, một ảnh khác lệch 10 pixel. Không thấy thay đổi bố cục hoặc nội dung.
- **Codex kết luận Đạt** cho C1. Hai trang bỏ cùng một bước chuyển tiếp, không phát sinh đường vòng ở luồng còn lại. Mở G2. Chưa kết luận về tốc độ học của người mới.

### 19/12/2026 · G8 · Tổng kết

Đã cập nhật README và [hướng dẫn kiến trúc](FRONTEND_ARCHITECTURE.md) với 13 sơ đồ, điều hướng theo 7 nhiệm vụ, cách debug và test ở đường dẫn mới. G1–G6 tác động 24 file mã ứng dụng. Giữ nguyên giao diện, hợp đồng, định dạng dữ liệu, các bước phức tạp của wizard, upload, biến thể, báo giá, gửi đơn và theo dõi thanh toán.

| Tìm từ URL, tính bằng giây | G0 | G8 | Điểm đối chiếu |
|---|---:|---:|---|
| Tên sản phẩm, tạo và sửa | 45 | 70 | Đi thẳng vào ProductGeneralInfoSection. Mất thời gian đọc lại route động. |
| Đăng nhập | 32 | 34 | LoginForm, adminDestination và nhánh chọn shop |
| Giá | 21 | 38 | Phân biệt layout xuất bản và giao diện dự phòng |
| Checkout | 21 | 30 | Giỏ, báo giá, gửi đơn, kết quả |
| Quyền | 22 | 31 | useStaff và AdminAccessProvider. Chưa kiểm chứng thực thi backend. |
| Chuyển trạng thái đơn | 29 | 30 | Phân biệt dialog danh sách và trang chi tiết |
| Trang cửa hàng | Gián đoạn | 40 | Nháp, xuất bản, renderer theo host |

Phiên agent mới từ 22:07:08 đến 22:12:16 không xem đáp án. Cả 7 nhiệm vụ tìm được đường đọc phía frontend. Sáu lần có thể so sánh đều lâu hơn G0. Thời gian bao gồm thao tác công cụ, lỗi glob với đường dẫn có ngoặc và phạm vi đọc bổ sung. Chưa thể kết luận đọc nhanh hơn hoặc người mới học xong sau 2–3 ngày. Trên PowerShell nên dùng `Get-Content -LiteralPath` với route động.

- Vitest 210 file, 1.082 ca đạt, 0 skip. TypeScript, lint (0 lỗi, 16 cảnh báo) và diff đạt. Đã kiểm tra cả test mới ngoài Git. Lệnh `npm run build` mặc định trên bản sao sạch đạt, manifest có đủ 82 trang và 3 route nội bộ/tài nguyên. Log độc lập ở `%TEMP%/datn-r12-build-verify-20261219-2216/build-default.log`. Lần thử với font mô phỏng ban đầu gặp lỗi Turbopack.
- Playwright mock 10/10 tại `%TEMP%/datn-r12-g8-20261219-221122/evidence/e2e-mock-utf8.log`. Mock còn thiếu GET /api/admin/invoices nên khung hóa đơn trả 404 khi mở từ thông báo. Không sửa WIP runner. Puck 4/4 tại G6. So sánh ảnh desktop/mobile ở G1. Các thay đổi khác không đổi markup hoặc style, chưa so ảnh toàn bộ 82 trang. Không dùng thanh toán thật, chưa chạy lại Journey, Smoke hoặc Performance trong R12.
- Giữ nguyên WIP Playwright và các thay đổi backend ngoài R12. Trạng thái chưa commit. Khi chuẩn bị commit, nhớ các file mới trong `tests/` và tài liệu. Không gom thay đổi E2E cùng R12.

### Mẫu ghi cho từng nhóm

- Ngày, bước, phạm vi PO duyệt, SHA và WIP cần giữ
- Nhiệm vụ đọc hiểu, đường đọc trước/sau và vướng mắc đã xử lý
- File giữ, gom, chuyển hoặc bỏ và lý do
- Hành vi cần giữ, lệnh kiểm tra, môi trường, kết quả, liên kết bằng chứng
- Worker tự review, lỗi và kết quả chạy lại
- Codex kiểm tra độc lập, kết luận, giới hạn và bước tiếp theo
- Nếu có thay đổi kế hoạch, ghi đề xuất, tác động và quyết định của PO
