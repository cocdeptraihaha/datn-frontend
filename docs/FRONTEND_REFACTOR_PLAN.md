# Kế hoạch refactor toàn bộ frontend DATN

**19/12/2026 · Product Owner đã duyệt R0–R10 · Frontend main tại 7e67300**

Đã triển khai R0–R10 trên cây làm việc local. Xem [kết quả và giới hạn](#8-brief-và-nhật-ký-cho-phiên-tiếp-theo). Phụ lục ghi 72 quyết định tách và 10 quyết định giữ.

## R11 · Tách logic và dùng chung thành phần

Theo yêu cầu bổ sung của PO ngày 19/12/2026, giữ nguyên cả 82 đường dẫn và giao diện. Phụ lục 9 ghi mốc R0–R10. Trong R11, 14 file `page.tsx` thay đổi, tổng số dòng của 82 file giảm từ 4.172 xuống 3.297. Không còn lời gọi trực tiếp `api.get/post/put/patch/delete` trong các file này.

- **Merchant** · Hook danh mục quản lý form, upload và cập nhật lạc quan. Hook kho hàng quản lý địa chỉ, form và tạo kho. `useMerchantStores` xử lý tải, thử lại, chuyển và xóa cửa hàng. Gói đăng ký tách truy vấn và xác nhận, dùng chung cách đọc lỗi với phần thanh toán quản trị.
- **Sản phẩm** · Dùng chung bố cục, thông tin chung, thông số, biến thể, ảnh biến thể và nút hành động. Hai trang giữ riêng quy trình tải ảnh, khởi tạo và lưu. Trình quản lý trang dùng lại khung mục và liên kết chỉnh sửa.
- **Storefront** · Trang giỏ và ngăn kéo dùng chung bộ điều chỉnh số lượng. Tách nội dung tài khoản khỏi kiểm tra phiên. Trang nội dung và chính sách dùng chung metadata và renderer, giữ quy tắc slug riêng. Hai trang kết quả thanh toán dùng chung trạng thái chờ.
- **Điều hướng** · `resolveOnboarding` quyết định trạng thái và đích đến. Route thực hiện chuyển trang. Tiếp tục giữ riêng chính sách đăng nhập và kiểm tra quyền theo tenant.
- **Đối chiếu** · [38 cặp ảnh desktop và mobile](../e2e-artifacts/refactor-review/r11/index.html) trên hai bản production local với dữ liệu giả lập. Gồm 30 cặp ảnh cho 14 trang thay đổi và trang gói cước quản trị dùng chung xử lý lỗi, thêm 8 cặp ảnh khi thao tác sản phẩm. 36 cặp trùng pixel. Hai cặp sửa sản phẩm desktop có 24 và 34 pixel lệch tối đa 1/255 mỗi kênh màu. Ảnh chỉ bao phủ trạng thái được chụp.
- **Kiểm tra local** · 1.079/1.079 Vitest trong 210 file, TypeScript, production build Webpack và 2 kịch bản Playwright journey mock đều đạt. ESLint có 16 cảnh báo cũ, 0 lỗi. Có thêm chốt chống gửi trùng trong lúc tạo hóa đơn quản trị. Không gọi API thật.

## 1. Bàn giao

**Mục tiêu của PO** là giảm JSX lặp, nhất là khối label, input, lỗi và Tailwind ở trường giá sản phẩm. Khi đọc một form phải thấy các trường nghiệp vụ. Khi sửa một thao tác phải tìm được nơi quản lý dữ liệu, trạng thái và giao diện của thao tác đó. Phạm vi gồm mọi khu vực frontend, component dùng chung, Page Builder, hạ tầng và kiểm thử.

1. Từ DATN đọc `AGENTS.md`, `frontend/AGENTS.md`, sổ tay, trạng thái, quy ước và bản đồ nghiệp vụ trong Obsidian. Nếu ở clone riêng, đọc [AGENT_CONTEXT](AGENT_CONTEXT.md) và [README](../README.md). Kiểm tra `.codegraph/` trước khi tìm code. Tại thời điểm lập kế hoạch frontend chưa có chỉ mục.
2. Kiểm tra chỉ đạo mới nhất của PO. Nếu chưa duyệt, trình tóm tắt **R0 → R1 → R2 → các miền R3–R9 → R10**, xin duyệt phạm vi trước khi sửa ứng dụng. Nếu đã duyệt toàn bộ, chủ động đi tiếp trong phạm vi đó. Những quyết định ở mục 7 tách riêng.
3. Chạy `git -C frontend status -sb`, `git -C frontend rev-parse HEAD`, `git -C frontend diff --stat` và `git -C frontend diff --cached --stat`. So bảng trang cuối tài liệu với cây hiện hành. Nếu HEAD đổi, bổ sung hoặc đánh dấu trang đã đổi trước khi phân công. Không coi số liệu cũ là kết quả phiên mới.
4. **Việc đầu tiên sau duyệt** là R0 và R1. Chỉ giao một lát cắt tạo/sửa sản phẩm. Chưa sửa kho, checkout, Puck hay format cả repo. Nếu thí điểm chưa chứng minh được khả năng dùng lại hoặc có thay đổi giao diện thì sửa thí điểm trước khi nhân rộng.
5. Codex điều phối và nghiệm thu độc lập. CommandCode thực hiện code, tự kiểm tra, tự sửa và chạy lại. Phiên khảo sát `dcfa3bb3-3762-4874-a2ea-0ad8ef638dd6` có chỉ thị chỉ đọc. Dùng phiên triển khai mới sau duyệt, giữ ID cho các lần sửa cùng đợt. Chạy cmdc từ DATN, lệnh ứng dụng tại frontend. Nếu bị chặn, báo nguyên nhân và chờ chỉ đạo đổi vai. Không tự thay worker.

**Tình trạng cây làm việc khi bàn giao (lịch sử trước triển khai)** có 15 đường dẫn thay đổi từ trước, gồm `.gitignore`, `README.md`, `docs/AGENT_CONTEXT.md`, `package.json`, `playwright.config.ts`, `e2e/full-workflow.spec.ts`, bốn spec journey/QR, ba cấu hình journey và hai script E2E. Phiên này bổ sung tài liệu và chèn liên kết vào handoff có sẵn. Không reset, stash, ghi đè, stage cả cây hoặc gộp việc đang dở vào commit refactor. Kiểm tra các script local tồn tại ở clone dùng thực thi.

## 2. Hiện trạng và tiêu chí thành công

| Bằng chứng tại checkout | Cách dùng để nghiệm thu |
|---|---|
| 82 trang; đọc mã nguồn hiện tại thấy 67 trang có `use client`, 0 trang dài trên 500 dòng, 4 trang còn gọi trực tiếp `api.*`; phụ lục dưới đây ghi từng route | Mỗi trang có quyết định giữ hoặc tách và bằng chứng. Không ép giảm số dòng hay chuyển trang tương tác thành server bằng mọi giá. Đây là thống kê mã nguồn, chưa phải kết quả QA. |
| [ProductCoreFields](../src/features/admin/products/ProductCoreFields.tsx), [ProductVariantRow](../src/features/admin/products/ProductVariantRow.tsx), [FormInput](../src/components/form/FormInput.tsx) dùng chung cho tạo/sửa sản phẩm | Hai nơi dùng chung một cách render giá, một nguồn style và liên kết lỗi. Cùng dữ liệu cho ra cùng payload trước/sau. |
| Query key/helper kết quả tách ở [query-keys.ts](../src/lib/query-keys.ts), [query-results.ts](../src/lib/query-results.ts); hook admin có `AdminAccessProvider` ở [features/admin/queries.ts](../src/features/admin/queries.ts) | Hook gắn với provider thuộc miền admin. Lớp dữ liệu dùng chung không import component. Query key và invalidation có test khi đổi shop; `src/lib/queries.ts` cũ đã được thay bằng các module này. |
| [InvoiceList](../src/features/superadmin/invoices/InvoiceList.tsx) và các dialog invoices; [PageEditor](../src/page-builder/editor/PageEditor.tsx) dùng model/hook/panel đã tách | Đọc riêng được tạo, hoàn tiền, thanh toán hoặc lưu nháp, xuất bản và khôi phục. Không tách file dữ liệu dài chỉ để đạt chỉ tiêu. |
| [use-debounced-value.ts](../src/hooks/use-debounced-value.ts) dùng chung cho [HeaderSearch](../src/components/storefront/HeaderSearch.tsx) và [ProductSearch](../src/page-builder/components/ProductSearch.tsx) | Một hook có kiểm thử thay đổi nhanh, đổi delay, unmount. Hai nơi gọi giữ cách hiển thị kết quả. |

**Giới hạn** giữ nguyên URL, deep link, query string, tiếng Việt, bàn phím, responsive, token màu, quyền, hợp đồng Laravel, cấu trúc dữ liệu Puck đã publish, cách làm tròn tiền, mã lỗi, cache và quy tắc thanh toán. Không thiết kế lại UI, đổi framework, nâng phiên bản, thêm tính năng hoặc đổi backend trong đợt tái cấu trúc. Nếu cần đổi hợp đồng thì dừng phần đó, đối chiếu hai repo và xin duyệt riêng. Các nguồn nghiệp vụ ở DATN gồm `docs/requirements/{pham-vi,srs,thiet-ke-giai-phap,truy-vet}.md`, mã và test hiện hành, [hợp đồng Super Admin](superadmin-contract.md) và chỉ đạo PO mới nhất.

## 3. Cấu trúc đích và cách trình bày

```text
src/
  app/                         URL, layout, metadata, params, ranh giới server/client
  features/
    admin/products/            ProductCoreFields, ProductVariantsSection, ProductListTable, submit hooks
    admin/payments/            payments, cod, reconciliations, refunds, report
    superadmin/invoices/       InvoiceList, CreateInvoiceDialog, RefundInvoiceDialog, ReconcileInvoiceDialog
    storefront/checkout/       địa chỉ, báo giá, tóm tắt, gửi đơn, chuyển thanh toán
    auth/                      xác thực và wizard dùng chung theo vai trò
  components/
    ui/                        primitive, style, ref, trạng thái focus và disabled
    form/                      Field, FormFieldError, FormInput, FormTextarea, FormSelect, FormCheckbox
    admin/ superadmin/ storefront/ address/ providers/
  hooks/                       hook dùng thật ở nhiều miền
  lib/                         HTTP, envelope, định dạng và tiện ích độc lập giao diện
  page-builder/                editor, renderer, fields, config và services riêng
  middleware.ts                giữ đường dẫn và hành vi trong đợt refactor
```

- Hướng phụ thuộc là `app → features → components dùng chung / hooks → lib`. UI cơ bản không import feature, router hay API nghiệp vụ. Code đặc thù một trang có thể đặt cạnh trang trong thư mục riêng. Chỉ tạo thư mục khi có file thực tế. Không thêm trang trung gian chỉ để render một wrapper.
- Một thành phần chính cho mỗi file. Tách khi có trạng thái, thao tác, vòng đời hoặc lý do thay đổi độc lập. Giữ JSX nhỏ tại chỗ. Tách theo nghiệp vụ thay vì cắt từng thẻ thành file. Tránh một DataTable hoặc FormBuilder có hàng chục cờ xử lý ngoại lệ.
- Component theo PascalCase, hook `useXxx`, module thường và thư mục theo kebab-case, giữ tên đặc biệt Next.js và tên primitive shadcn. Test đặt kế bên. Đổi tên trên Windows phải kiểm tra đúng chữ hoa/thường trong Git và CI Linux. Không đổi tên đại trà các file ổn định.
- Trong file xếp directive, React/Next, thư viện, import nội bộ, type, hằng số, helper thuần, component. Trong component đặt hooks theo phụ thuộc, giá trị suy ra, effect đồng bộ bên ngoài, handler, loading/error/empty và JSX chính. Hook luôn trước return điều kiện. Tránh comment đánh số, component lồng, effect chỉ để tính lại giá trị và memo hóa phép tính rẻ.
- Theo style dự án dùng hai khoảng trắng, nháy kép, dấu chấm phẩy trong TypeScript, tách props dài, dùng `cn` cho trạng thái. Đưa style lặp vào variant thay vì chép chuỗi class. Kiểm tra cấu hình thực trước khi đề xuất formatter. Nếu duyệt Prettier và plugin, thêm lệnh kiểm tra trên phần đã chuyển, tách commit format. Tránh tự sửa nguồn sinh, fixture hoặc code bên thứ ba.
- Giữ server component cho dữ liệu phù hợp. Chỉ chuyển biên client khi đã kiểm tra context, serializable props, URL, Suspense và hydration. Đọc hướng dẫn đúng bản ở `node_modules/next/dist/docs/`. Giữ `React.cache` cho dữ liệu cùng request, `Promise.all` cho tác vụ độc lập và dynamic import như [OrderDetailDialog trong AdminOrdersContent](../src/features/admin/orders/AdminOrdersContent.tsx#L10). Không tạo barrel kéo editor vào storefront.

## 4. R1 chi tiết — làm mẫu ở trường giá

**Hiện trạng** đã có [Field](../src/components/form/Field.tsx), [FormFieldError](../src/components/form/FormFieldError.tsx), [FormInput](../src/components/form/FormInput.tsx), [FormTextarea](../src/components/form/FormTextarea.tsx), [Input](../src/components/ui/input.tsx) có variant tương thích và [schema sản phẩm](../src/lib/product-form-schema.ts); hai form sản phẩm dùng [ProductCoreFields](../src/features/admin/products/ProductCoreFields.tsx), [ProductVariantRow](../src/features/admin/products/ProductVariantRow.tsx) và các section chung. React Hook Form và Zod giữ vai trò ban đầu. Xem kết quả so sánh hai form ở mục 8.

```tsx
// Mẫu API đã có consumer trong ProductCoreFields
<FormInput
  id="product-base-price"
  label="Giá niêm yết cơ bản (VND)"
  type="number"
  min={0}
  required
  placeholder="250000"
  registration={register("base_price", { setValueAs: nullableNumberInput })}
  error={errors.base_price?.message}
  inputClassName="font-semibold"
/>
```

1. Tạo kiểm thử đặc tả trước khi di chuyển. Ghi nhận ID đang dùng, label, dấu bắt buộc, kiểu, min, step hiện có, placeholder, đậm, màu, focus và thông báo. Chụp giá trị gửi đi với dữ liệu giả. Xác minh cả hai trang đều khớp.
2. Tách khung Field chịu trách nhiệm label, hint và lỗi. FormInput nối với input native và registration đã có kiểu từ RHF. Dùng một nguồn tên, giữ nguyên ref, onBlur, onChange. Không dùng `any`, không đăng ký hai lần, không ép toàn bộ trang dùng FormProvider chỉ để giảm vài ký tự. Nếu cần context ở cây sâu, dùng FieldPath có kiểu và subscribe theo trường. Chỉ dùng Controller khi control thật sự controlled.
3. Giữ ID tường minh cho selector hiện có. Dùng ID ổn định khi caller không truyền. Label trỏ đúng control, lỗi có `role="alert"`, ghép ID hint và lỗi vào `aria-describedby` khi chúng tồn tại. Chỉ đặt `aria-invalid` khi lỗi. Không để dấu sao trùng, không đổi disabled thành readOnly. Không để component dùng chung phụ thuộc ngược vào admin. Nếu di chuyển helper lỗi, giữ đường import tương thích đến khi hết consumer.
4. Giữ phép chuyển chuỗi rỗng thành null, không đổi 0 thành rỗng. Giữ schema, tên `base_price`, thông báo tiếng Việt và mapping lỗi 422. Chưa thêm tự định dạng VND hoặc chặn số thập phân mới. Chỉ tạo CurrencyField nếu các nơi gọi thực sự chung quy tắc tiền.
5. Sau giá, thử một trường text và một dòng `variants.${index}.price`. Kiểm tra thêm, xóa, sắp xếp theo hành vi đang có, key ổn định, lỗi SKU và giá đúng dòng sau thay đổi. Chia phần thông tin chung, biến thể, thông số, ảnh thành nhóm dùng chung giữa tạo và sửa. Tách tải dữ liệu, reset và submit riêng cho từng trang.
6. Đạt khi hai form không còn tự viết lại khối label/input/error giá, không mất dữ liệu khi lỗi, focus đúng trường, 422 không nhảy dòng, phản hồi shop cũ không ghi vào form mới. Đo lại số khối lặp, đối chiếu ảnh và payload. Nếu API component khó đọc hơn cách cũ thì thu gọn trước khi chuyển các miền tiếp theo.

## 5. Lộ trình thực hiện và điều kiện đóng từng đợt

R0–R2 làm theo thứ tự. Sau đó thực hiện từng nhóm nhỏ theo phụ thuộc, mỗi lần chỉ có một bên sửa file dùng chung. Đợt nào chạm miền khác thì chạy lại cả luồng liên quan. Mỗi dòng dưới đây cần kèm test và bàn giao theo mục 6.

### R0 · Chốt hiện trạng và chuẩn bị kiểm chứng

- [x] Chụp trạng thái Git, phiên bản Node/npm, lockfile, script sẵn có và cảnh báo hiện hữu. Thống kê route, import ngược, form, CSS trùng, test theo miền. Ghi các lỗi có sẵn riêng. Không sửa chúng chung với refactor.
- [x] Chạy bộ nền phù hợp mục 6. Lưu ảnh desktop và mobile, request mẫu đã loại dữ liệu nhạy cảm, số lần gọi API, bundle các trang trọng yếu. Dùng cùng môi trường trước và sau. Nếu bộ nền lỗi, xác định phạm vi bị chặn và tiếp tục phần độc lập.
- [x] Đọc `components.json`, `globals.css`, `AdminUI.tsx`, `superadmin/ui.tsx`, `components/ui` và test kiểm tra source. Chốt bảng component có sẵn, nơi dùng, token và khác biệt. Không chạy lệnh ghi đè shadcn.

### R1 · Thí điểm form sản phẩm

- [x] Làm theo mục 4. Tách đợt kiểm thử đặc tả, đợt component giá với hai consumer, rồi các trường text và biến thể. So lại test sản phẩm, theme và validation trước khi mở rộng.
- [x] Ghi ví dụ cách dùng được nghiệm thu, quy ước ngoại lệ và ảnh trước/sau vào handoff. Thử tìm khối giá bằng ID ở hai trang để xác minh không còn markup lỗi và class lặp lại.

### R2 · Nền tảng dùng chung

- [x] **UI.** Dùng lại PageHeader, SectionCard, StatCard, EmptyState của AdminUI, TablePagination, ResourceTable, ConfirmDialog và các badge theo đúng miền. Tách phần chung của loading, lỗi, thử lại, filter, dialog, form submit khi có hai consumer tương thích. Giữ token `--app-*`, `--sa-*` và theme tenant riêng. Kiểm tra tiêu đề dialog, Escape, trả focus, loading, double click và nút hủy.
- [x] **Form.** Mở rộng textarea, select, checkbox và nhóm lựa chọn theo nhu cầu. Giữ input tìm kiếm và filter nhẹ. Không chuyển chúng sang RHF hàng loạt. Không áp dụng một schema cho các vai trò có hợp đồng khác nhau. So khớp lỗi lồng nhau với `lib/form-validation.ts`.
- [x] **Dữ liệu.** Vẽ danh sách consumer của các module query hiện tại (`src/lib/query-keys.ts`, `src/features/*/queries.ts`, `src/features/admin/queries.ts`) và test tương ứng. Tách lần lượt admin list/prefetch, catalog, customer orders, cart, checkout. Chuyển hook cần AdminAccessProvider về admin. Đưa query key dùng chung xuống module độc lập, giữ nguyên chuỗi key, enabled, phân trang, stale time, retry, optimistic update, rollback và invalidation. Dùng export chuyển tiếp tạm nếu cần, gỡ sau khi chuyển hết import và mock.
- [x] **HTTP.** Giữ ranh giới `api.ts`, `customerApi.ts`, `superadmin/api.ts` và Page Builder. Chỉ chia sẻ phần thuần như đọc envelope hoặc định dạng. Kiểm tra host, tenant, loại phiên đăng nhập, hủy hoặc bỏ qua phản hồi muộn, lỗi 401/403/422/409/5xx và cách retry thao tác ghi. Không thay cấu trúc payload hoặc tự đổi query key.
- [x] **Hook và provider.** Gộp debounce đã xác nhận. Kiểm kê useAccessToken, CustomerAuthProvider, app-theme, listener storage, timer và cleanup. Chỉ hợp nhất đăng ký sự kiện khi cùng nguồn và semantics. Test mount lại, đổi tab, logout và đổi shop. Không gộp token của các vai trò.
- [x] **Hoàn thành** khi caller đã chuyển chạy được, không có vòng import mới hoặc import provider trong lõi query đã tách. Mỗi abstraction có consumer thật và test ở mức phù hợp.

### R3 · Vỏ ứng dụng, marketing, đăng nhập và chọn shop

- [x] Kiểm tra `middleware.ts`, root layout, layout từng nhóm, providers, metadata, font, landing CSS và favicon. Giữ route công khai, chuyển hướng, host gốc/platform/tenant, query string và hiển thị đầu trang. Đối chiếu landing trên mobile và desktop.
- [x] Tách form login, register, quên/đặt lại mật khẩu, lời mời. Chia wizard create-store thành các bước theo UI thực tế, tách lấy gói, chọn mẫu, dữ liệu nháp và gửi yêu cầu. Giữ tiến/lùi, lỗi theo bước, onboarding và subscription.
- [x] Kiểm tra AdminShell, menu, sidebar, gate và banner quyền. Dùng hai shop có quyền khác nhau, đổi shop đang tải, refresh và back. Không hiện dữ liệu shop cũ, redirect lặp hoặc thao tác ngoài quyền. Xác minh staff có và không có quyền cùng merchant và platform.

### R4 · Merchant Admin ngoài thanh toán và trình dựng trang

- [x] **Catalog.** Hoàn tất list, new, edit sản phẩm từ R1. Tách danh mục cây, thuộc tính, mẫu biến thể, kho, địa điểm và media. Giữ lọc, phân trang, slug, SKU, ảnh chính, thứ tự, số lượng, upload thất bại và phục hồi form.
- [x] **Điều hành.** Dashboard, khách hàng, đánh giá, giảm giá, nhân viên, shop, subscription, apps, thông báo và hỗ trợ. Chia filter, bảng, panel chi tiết và thao tác ghi. Dùng lại dialog theo quyền. Kiểm tra optimistic update thất bại trả hàng về đúng bộ lọc và đúng shop.
- [x] **Đơn hàng.** Tách list, detail, trạng thái, hóa đơn, hoàn hàng và thông báo. Kiểm tra deep link mở đúng đơn, quay lại giữ trang, badge cập nhật, không mất trạng thái đang thao tác. Dùng chung CodEvidenceDialog cho chứng từ COD từng đơn ở danh sách và trang chi tiết. Đối soát nhiều đơn ở R7 dùng form riêng theo hợp đồng API.

### R5 · Super Admin

- [x] Ưu tiên invoices. Tách bảng, bộ lọc theo tenant, PDF, tạo hóa đơn, thanh toán, hoàn tiền và đối soát. Giữ idempotency, trạng thái busy và thông báo lỗi độc lập. Hủy modal không tạo request. Lỗi ở một thao tác không reset thao tác khác.
- [x] Tiếp đến tenants, users, roles, subscriptions, plans, coupons, payments, transactions và dashboard. Phân chia panel theo nhiệm vụ, giữ tenantId, route param, số tiền, khoảng ngày, action theo trạng thái và query key.
- [x] Rà tất cả trang vận hành còn lại trong phụ lục. Tận dụng `ResourceTable` và `TableShell` khi phù hợp. Giữ trang chỉ đọc, trạng thái API chưa hỗ trợ, lọc và phân trang. Kiểm tra support access bắt đầu/kết thúc trên mock và không giữ context sau khi thoát. Không thực hiện thao tác vận hành thật.

### R6 · Storefront, tài khoản và giỏ hàng

- [x] Chia header, tìm kiếm, banner, điều hướng, trang chủ, nội dung, chính sách, collections và chi tiết sản phẩm. Giữ metadata, theme shop, URL, fallback layout, ảnh, chọn biến thể, giá và review. Test trang thiếu dữ liệu và shop tạm dừng.
- [x] Tách account thành đơn hàng, lọc/chi tiết, hồ sơ, OTP và sổ địa chỉ. Giữ trạng thái theo tab và phân trang. Dùng lại AddressFields sau khi kiểm tra tỉnh/phường, reset phụ thuộc, thao tác bàn phím, cuộn, mobile và mapping lỗi.
- [x] Kiểm tra drawer và trang cart dùng cùng dữ liệu. Thử thêm, sửa nhanh, xóa, lỗi rollback, item tạm, hết hàng, giỏ trống và mua ngay tách session. Không dùng dữ liệu khách khác sau logout hoặc đổi shop.

### R7 · Checkout và giao dịch nhạy cảm

- [x] Sau R4 và R6, tách trình bày địa chỉ, mã giảm giá, báo giá, lựa chọn phương thức, tổng tiền và gửi đơn. Giữ hiệu lực token báo giá, mã đi kèm, xác nhận lại khi đổi giá, chặn khi đồng bộ hoặc dừng bán, chống gửi trùng. Chụp số request trước/sau. Xử lý thay đổi hành vi theo mục 7.
- [x] Kiểm tra COD, SePay QR, success, VNPay return hiện có với dữ liệu giả. Giữ thứ tự điều hướng, reload, trạng thái chờ/thành công/lỗi/hết hạn, dọn timer, phân biệt lỗi mạng và chưa thanh toán. Không suy ra đã trả tiền chỉ từ URL trả về.
- [x] Merchant payments, chứng từ COD, refunds, reconciliation, reports. Tách filter, bảng và action. Hủy không ghi, gửi lặp không nhân đôi, không cập nhật nhầm đơn, lỗi giữ form. Chạy mock và test độc lập từng vai trò. Không chuyển tiền, hoàn tiền hay kích hoạt IPN thật.

### R8 · Online Store và Page Builder

- [x] Tách danh sách trang, điều hướng, trạng thái bản nháp/xuất bản. Giữ PageEditorLoader tải động. Chia PageEditor theo hydrate, validation, autosave, publish, history/restore, viewport và preview. Giữ version, timer, thứ tự ghi, cảnh báo sửa chưa lưu và xử lý xung đột 409.
- [x] Đối chiếu `puck.config.tsx` với `render.config.tsx`, trường tùy chỉnh, template, preset, layout sản phẩm và dữ liệu cũ. Tách import editor khỏi renderer. Kiểm tra bundle trước khi thay barrel. Không đổi tên block, ID, props đã lưu hoặc schema. Render được fixture cũ và layout thiếu thành phần theo fallback cũ.
- [x] Kiểm tra SSR của CampaignBanner với reduced motion bật/tắt, 0/1/n slide, giảm số slide, điều hướng bàn phím. Rà StoreHeader, FaqCategories, default array/object và hook bị tắt lint. Chỉ sửa lỗi xác nhận được theo mục 7. So sánh editor, preview và trang công khai cùng shop.

### R9 · Chất lượng xuyên suốt

- [x] Đo lại tải trang, bundle, request, render và cleanup trên landing, dashboard, form sản phẩm, invoices, PDP, checkout và editor. Ghi cùng route, thiết bị, build, dữ liệu và số lần đo. Phân tích chênh lệch trước khi thêm lazy load, Suspense hay đổi cách tải. Kiểm tra ảnh, font, script và metadata.
- [x] Xem lại CSS toàn cục, theme sáng/tối, zoom, mobile, focus, nhãn, lỗi đọc được, điều hướng bằng phím, bảng rộng và dialog. Rà test dùng `readFileSync` hoặc so class nguồn. Bổ sung test hành vi trước khi thay assertion. Giữ kiểm tra token, contrast và quy tắc tĩnh có giá trị riêng.
- [x] Kiểm tra Vitest setup, test-mocks, test-utils, Playwright config, script, Selenium, public assets và CI. Phân biệt mock, smoke, real, performance và VPS. Không xóa luồng riêng hoặc đánh dấu pass khi skip. Không thay các file automation đang dở nếu chưa phối hợp.

### R10 · Chốt và bàn giao

- [x] Đối chiếu lại toàn bộ danh sách trang và các module không có route. Ghi rõ từng mục đã chuyển hoặc giữ nguyên kèm lý do. Gỡ shim, import, CSS và fixture thừa sau khi xác minh không còn consumer, kể cả dynamic import, test và route đặc biệt.
- [x] Chạy kiểm tra tổng hợp mục 6. So diff lần cuối, sửa README về cấu trúc, cách thêm field/feature, script và giới hạn, cập nhật handoff và Obsidian. Lưu bằng chứng, ngoại lệ, điểm trở lại và việc còn mở. Không gắn trạng thái triển khai production khi mới test local.

## 6. Kiểm thử, nghiệm thu và quay lui

Chạy từ `DATN/frontend` trên môi trường local cô lập. Kiểm tra script, host, port, file đang dở và dịch vụ đang chạy trước. Đây là **lệnh đề xuất**, chưa phải nhật ký pass.

```powershell
# R1 và thay đổi schema/form
npm test -- "src/app/(app)/admin/products" "src/features/admin/products" "src/components/form" "src/lib/product-form-schema" "src/lib/form-validation"
# R2 và thay đổi cache/query
npm test -- "src/features/admin/queries" "src/lib/query-keys" "src/lib/query-results" "src/lib/api" "src/lib/customerApi"
# Fallback nếu npm shim lỗi trên Windows
node node_modules/vitest/vitest.mjs run --configLoader runner "src/app/(app)/admin/products" "src/components/form"
# Mỗi mốc tích hợp
npx tsc --noEmit
npm run lint
npm test
npm run build
npm run bundle:report:compare
# Chạy riêng khi có cấu hình mock local và cổng sẵn sàng
npm run test:e2e:journey:mock
git diff --check
git status -sb
```

- Kiểm tra Vitest thực sự tìm thấy cả test tạo và sửa, bổ sung tên test mới vào filter. Nếu Windows lỗi nạp config, thử `node node_modules/vitest/vitest.mjs run --configLoader runner`. Ghi đúng lệnh và số ca. Không dùng cờ cho phép thiếu test để báo đạt.
- Trước mỗi lần bàn giao nhỏ chạy test đúng file và consumer, TypeScript, lint và diff. Trước khi đóng mỗi đợt tích hợp chạy bộ đầy đủ, build và E2E phù hợp. So bundle sau build khi phạm vi tác động tải trang. Không chạy build đồng thời với dev dùng chung .next. Ghi lại lỗi nền, lỗi mới, skip, blocker và điều kiện chạy lại.
- Script journey mock hiện phụ thuộc file local chưa commit, dùng app 18520 và mock API hướng 18500. Kiểm tra config, interception và dữ liệu giả. Nếu thiếu, dùng test tương ứng có trong checkout hoặc báo thiếu bằng chứng. Đọc testMatch và webServer của các cấu hình workflow, smoke, Puck, admin-review, real và perf trước khi chọn. Không suy diễn một suite bao phủ mọi chức năng.
- Với Playwright dùng locator theo role/label, assertion chờ điều kiện, fixture độc lập, kiểm tra request và console, không sleep cố định. Lưu ảnh cùng viewport, ví dụ 390×844 và 1440×900, so trạng thái bình thường/lỗi/loading. Không đưa dữ liệu thật, token, cookie hoặc trace chưa lọc vào repo.
- Mọi đợt phải giữ URL, hợp đồng và giao diện đã chốt, không thêm cảnh báo chưa giải thích. Rerun ca lỗi sau sửa, kiểm tra độc lập diff và ca rủi ro cao. Ghi nhận phát hiện mới ở backlog. Không bỏ test để hợp thức hóa thay đổi.

| Kịch bản bắt buộc khi chạm phần liên quan | Kết quả cần quan sát |
|---|---|
| Shop A → B, quyền owner/staff khác nhau, response A đến muộn | Chỉ hiện dữ liệu, điều hướng và quyền hiện hành của B |
| Gốc, platform và hai tenant, refresh deep link | Host, metadata, theme, đăng nhập, redirect và trạng thái bị chặn đúng ngữ cảnh |
| Gửi hợp lệ, rỗng, 0, ngoài biên, lỗi 422 và lỗi mạng | Payload tương đương, đúng nhãn/lỗi, giá trị hợp lệ còn nguyên, có thể thử lại |
| Danh sách lọc và đổi trang, tạo/sửa/xóa lỗi | Cache cập nhật đúng hàng, rollback đúng trang, không nhân bản |
| Giỏ thường và mua ngay, giá thay đổi, nhấn đặt hai lần | Báo giá phù hợp, hỏi xác nhận khi cần, không có đơn trùng |
| Puck lưu, xung đột, tải lại, publish, restore | Không mất bản nháp ngoài ý muốn, renderer đọc đúng dữ liệu công khai |
| Hóa đơn và thanh toán giả lập | Đúng số tiền, trạng thái, khóa chống lặp và quyền, hủy không ghi |

**Cách chia thay đổi và quay lui.** Mỗi lát cắt gồm code và test liên quan, tách thay đổi format, di chuyển thuần và sửa hành vi. Duy trì đường gọi cũ đến khi chuyển xong consumer. Nếu hồi quy, dừng nhân rộng, ghi ca tái hiện, đưa consumer bị ảnh hưởng về đường gọi đã kiểm chứng hoặc chuẩn bị revert riêng thay đổi gây lỗi theo quyền hiện hành. Kiểm tra lại ca lỗi và luồng liền kề. Không reset cả repo. Chỉ commit, push hoặc deploy theo ủy quyền hiện hành sau khi kiểm tra tác động CI. Phiên lập kế hoạch không thực hiện các thao tác đó.

## 7. Quyết định ngoài phạm vi tự động

| Đề xuất cần tách | Bằng chứng cần lấy và cách quyết định |
|---|---|
| Chỉ tính lại mã giảm giá khi nhấn Áp dụng | [useCheckoutQuote](../src/features/checkout/useCheckoutQuote.ts) đang theo dõi `couponCode` và có refreshQuote ở nút. Đếm request khi gõ, xóa, áp dụng, đổi giỏ và submit. Nếu đổi UX, PO chọn tự động hay xác nhận. Bảo đảm token luôn khớp mã đã áp dụng. |
| Timeout và cache server | [Theme](../src/lib/storefront-theme-server.ts) có timeout, [trang công khai](../src/page-builder/services/site-pages-server.ts) dùng HTTP riêng. Mô phỏng chậm, mất kết nối và hai shop trước khi chọn timeout/fallback. Giữ cache theo request. Chưa bật cache xuyên request, đổi TTL hoặc hiển thị theme mặc định trong lúc chờ. |
| Lỗi hydration, chuyển động, storage, listener | Xác minh bằng SSR/hydration, đổi tab, đổi tài khoản và profile. Tách bugfix đã xác nhận, giữ tương thích key cũ, không tự thay phiên đăng nhập, namespace hoặc API trình duyệt trên diện rộng. |
| Công cụ, kiến trúc chạy và hợp đồng | Duyệt riêng phụ thuộc mới, nâng Next, đổi middleware, formatter toàn kho, CI, thay đổi API hoặc schema Puck. Đợt không phụ thuộc vẫn tiếp tục. |

## 8. Brief và nhật ký cho phiên tiếp theo

### Đối chiếu ảnh toàn bộ 82 route ngày 19/12/2026

CommandCode chụp bằng Chromium trên hai bản Next production Webpack cô lập, dùng dữ liệu giả và cùng bộ phụ thuộc. [Xem ảnh cạnh nhau](../e2e-artifacts/refactor-review/doi-chieu-82/index.html) · [Tải gói ảnh và kết quả](../e2e-artifacts/refactor-review/doi-chieu-82.zip). Bằng chứng ở máy local, được Git bỏ qua.

- Mốc gốc `7e67300` và cây làm việc sau refactor. 82 route × 2 viewport (1440×900, 390×844) × 2 phiên bản cho 328 PNG. Cả 164 cặp có cùng kích thước ảnh. 136 cặp trùng pixel, 22 cặp lệch tối đa 4/255 mỗi kênh RGB. Sáu cặp còn lại có 4–193 pixel vượt ngưỡng trên từng ảnh, xem bộ lọc Cần xem kỹ. Có thể kiểm tra SHA-256 trong `kiem-tra.json`.
- Ảnh cho thấy bảng tại `/superadmin/tenants` cao thêm 8 px trên mobile do thứ tự class của nút trạng thái. Đã trả về thứ tự cũ và chụp lại cả hai màn hình. Mobile trùng pixel, desktop lệch tối đa 4/255. [Ảnh lúc phát hiện](../e2e-artifacts/refactor-review/all82/findings/tenants/). Sau sửa, 5 test trang tenants và ESLint file liên quan đạt.
- Đã chụp lại onboarding chưa có shop, tài khoản đăng nhập, QR sandbox đang chờ, trang có ảnh demo và Page Builder đã tải. Route `/collections` chuyển sang `/collections/all` đúng thiết kế. Có sự kiện lỗi Event trên editor ở cả hai bản khi chặn tài nguyên ngoài. HTTP 200 và ảnh không thay cho kiểm thử thao tác hay xác nhận dữ liệu thật. Ảnh tổng hợp từ nhiều đợt, lần sửa nút trạng thái chỉ chụp lại khu vực liên quan.

### Nghiệm thu bổ sung 16 mục ngày 19/12/2026

Đã đối chiếu 34/34 mục theo phạm vi local. Dấu chọn xác nhận công việc và kiểm tra ghi trong mục đó. Các phát hiện ngoài phạm vi tự động ở mục 7 được ghi riêng. Không có commit, push, deploy, API thật hoặc chỉnh backend.

- **R0 và R2** · [Bảng component và token](REFACTOR_UI_INVENTORY.md). Hai form sản phẩm dùng FormSelect và FormCheckbox bên cạnh FormInput và FormTextarea. Chỉ dùng chung các trường có cùng kiểu hiển thị. Kiểm tra lỗi lồng nhau, hủy, Escape, focus, chặn gửi lặp, retry HTTP, phiên theo host, storage và dọn listener. Xem các test cạnh AdminFormDialog, RefundActionDialog, CustomerAuthProvider, AdminAccessProvider, axiosRetry và app-theme-provider.
- **R3** · Rà middleware, metadata, font, giao diện landing, điều hướng owner/staff. Test chuyển shop khi request cũ chưa xong, phản hồi sau logout, chặn chuyển chồng và shop ngoài membership. Merchant, platform và khách giữ phiên riêng.
- **R4 và R5** · Kiểm tra deep link, quay lại danh sách, phân trang, badge và thông báo. CodEvidenceDialog dùng ở OrderDetailDialog và orders/[identifier]. Chứng từ từng đơn gửi reference và amountDong. Form đối soát vẫn gửi order_ids và received_amount, tránh đổi giao diện hoặc trộn hai thao tác. Các bảng vận hành đã dùng TableShell khi phù hợp. 33 ca trong 9 file đơn hàng và hỗ trợ đạt. Kết thúc hỗ trợ chỉ gỡ cache đúng ID, giữ phiên khác, bỏ qua phản hồi cũ.
- **R6** · Tách tìm kiếm, banner và thao tác giỏ dùng chung với drawer. Kiểm tra thiếu dữ liệu, shop tạm dừng, số lượng, hết hàng, dòng tạm, rollback đồng thời, phản hồi muộn sau đổi phiên, giỏ mua ngay và giỏ thường. Xóa cache React Query khi logout, OTP và phiên bị từ chối. Không đổi mã giỏ lưu ở trình duyệt. Việc phân tách giỏ trên server phụ thuộc API hiện hành.
- **R7** · Kiểm tra đơn COD, trạng thái QR, reload, callback, lỗi mạng, hết hạn, token thiếu, dọn timer, không coi URL là bằng chứng thanh toán. Test guard gửi lặp, giữ form khi lỗi, chọn đúng bản ghi, hủy không ghi, đối soát, hoàn tiền và báo cáo trên mock.
- **R8** · 20 ca CampaignBanner gồm SSR, 0/1/n slide, giảm slide, phím và chuyển động. So fixture cùng shop qua cấu hình editor và SitePageRenderer, kiểm tra dữ liệu cũ, FaqCategories và mảng mặc định. StoreHeader dùng categories mặc định để hiển thị. **Phát hiện theo mục 7** khi bật giảm chuyển động, SSR có class transition-transform nhưng render đầu phía client bỏ class đó. Đã tái hiện cảnh báo hydrateRoot trong JSDOM với BannerContent giả lập. File CampaignBanner.tsx không đổi so với HEAD. Chưa thay hành vi chuyển động hoặc hydration trong refactor.
- **R9** · Bổ sung tên truy cập cho liên kết quay lại, xóa thông số, ô mã giảm giá và đánh giá sao. Kiểm tra 10 trang × 2 kích thước, tối đa 10 lần Tab mỗi lượt. Tất cả trả 200, khớp nhóm CSS đã đo, số request lúc tải theo endpoint, không còn control bị công cụ báo thiếu tên. Ba hộp thoại tạo/sửa sản phẩm và hóa đơn trên cả hai kích thước đóng được bằng Escape và trả focus. Hóa đơn trước đây không đóng bằng Escape, vì vậy so riêng trang không mở dialog. Super Admin mặc định tối nên thao tác chọn tối không làm đổi token. Kiểm tra reflow bằng thu hẹp viewport, không phải zoom thực của hệ điều hành.
- **R10** · TypeScript đạt, ESLint 0 lỗi và 16 cảnh báo (14 trong Selenium .venv, 2 thẻ ảnh cũ), 1.030/1.030 Vitest trong 205 file, build production và 2 Playwright journey mock đạt. Next cảnh báo middleware cũ. Giữ nguyên WIP và chỉ rollback từng miền sau khi kiểm tra consumer.
- **Giới hạn** · 62 cặp ảnh trang cùng trạng thái có cùng kích thước, 52 cặp trùng pixel, 10 cặp lệch 6–234 pixel. Sáu phép thử dialog đánh giá hành vi riêng. Đợt chụp toàn bộ 82 route được ghi riêng ở đầu mục 8. Hai bản đều ghi Event tại editor khi chặn tài nguyên ngoài. Ba request prefetch khi di chuyển bằng bàn phím tới khách hàng, đánh giá và giảm giá chưa có fixture trong phép đo admin. Journey mock dùng palette dự phòng khi SSR gọi cổng 18500. Không chạy real/VPS.

#### Số đo local

Hai build production cùng dependency so với 7e67300 có cùng 83 entry kể cả global error. Chênh lệch gzip từ −5.435 đến +3.573 byte, tăng nhiều nhất ở collections. Snapshot cũ trong scripts khác mốc Git. Chưa có căn cứ đổi lazy loading hoặc cache. [Bằng chứng local](../e2e-artifacts/refactor-review/) gồm before.json, verified.json, harness-r9.zip và các thư mục runs ngày 19/12 có mốc 09-19-52 (chính), 09-24-28 (hóa đơn không mở dialog), 09-29-42 (kiểm tra lại nhãn trên bốn trang). Git bỏ qua thư mục này.

Mỗi cặp đo một lần trên Chromium dev webpack, cùng mock, 1440×900 và 390×844. Bảng đo chính dùng cùng lượt trước/sau, không thay số thời gian bằng kết quả chạy riêng. API đếm lúc tải. DOM đếm đợt thay đổi qua MutationObserver, không đếm render React. Các số thời gian có ảnh hưởng biên dịch và tải máy. Chỉ báo cleanup gồm cả trang đích. PDP chuyển tài liệu mới nên không có delta cùng tài liệu. Không kết luận thời gian production hoặc loại trừ mọi rò rỉ.

| Trang và kích thước | Điều hướng trước → sau (ms) | API trước → sau | Đợt DOM trước → sau | Cleanup |
|---|---:|---:|---:|---|
| admin-dashboard-desktop | 5709 → 5325 | 4 → 4 | 30 → 30 | client-click |
| admin-dashboard-mobile | 1968 → 1941 | 4 → 4 | 30 → 30 | client-click |
| admin-notifications-desktop | 2470 → 2465 | 4 → 4 | 29 → 29 | client-click |
| admin-notifications-mobile | 1488 → 1495 | 4 → 4 | 29 → 29 | client-click |
| landing-desktop | 3707 → 3771 | 0 → 0 | 22 → 22 | client-click |
| landing-mobile | 1336 → 1371 | 0 → 0 | 22 → 22 | client-click |
| login-desktop | 1406 → 1426 | 0 → 0 | 25 → 25 | client-click |
| login-mobile | 1568 → 1487 | 0 → 0 | 25 → 25 | client-click |
| page-editor-desktop | 9468 → 9886 | 5 → 5 | 35 → 35 | client-click |
| page-editor-mobile | 2322 → 2422 | 5 → 5 | 35 → 34 | client-click |
| product-edit-desktop | 3114 → 3767 | 11 → 11 | 29 → 30 | client-click |
| product-edit-mobile | 1806 → 1765 | 11 → 11 | 30 → 30 | client-click |
| product-new-desktop | 3223 → 3956 | 6 → 6 | 31 → 31 | client-click |
| product-new-mobile | 1737 → 1519 | 6 → 6 | 31 → 31 | client-click |
| storefront-checkout-desktop | 3222 → 4483 | 4 → 4 | 30 → 30 | client-click |
| storefront-checkout-mobile | 1793 → 2252 | 4 → 4 | 30 → 30 | client-click |
| storefront-pdp-desktop | 7766 → 7423 | 4 → 4 | 27 → 27 | goto-fallback |
| storefront-pdp-mobile | 1873 → 1669 | 4 → 4 | 27 → 27 | goto-fallback |
| superadmin-invoices-desktop | 3056 → 3519 | 3 → 3 | 31 → 31 | client-click |
| superadmin-invoices-mobile | 2060 → 1717 | 3 → 3 | 30 → 30 | client-click |

**Điều chỉnh thứ tự theo PO** · Ưu tiên sửa trước, gom kiểm thử vào một lượt sau khi sửa. Rà diff thí điểm trước khi nhân rộng. Bộ nền sản phẩm và validation do CommandCode chạy trước điều chỉnh đạt 39 ca trong 4 file. Sau khi sửa, dựng lại phiên bản trước từ Git để đối chiếu.

**19/12/2026 · R0–R1** · PO duyệt R0–R10, giữ riêng mục 7. CommandCode `bb65d43f-3c04-452d-9d71-0f1a1e1812ab`. Codex đối chiếu 82/82 đường dẫn phụ lục khớp Git trên main `7e67300051173a949beaa2685425be7ab2442155`. Node v24.15.0, npm 12.0.2. Trước triển khai có 6 file tracked đang sửa và 10 file untracked gồm kế hoạch, không có file staged. Git cảnh báo LF → CRLF ở playwright.config.ts.

**19/12/2026 · R10 tài liệu** · Cập nhật `README.md`, `docs/AGENT_CONTEXT.md`, `docs/FRONTEND_REFACTOR_PLAN.md` để phản ánh cây mã nguồn hiện tại: `features/`, `hooks/`, `components/form/`, module query mới và các page wrapper/route-local. Phụ lục 82 route ghi quyết định tách/giữ theo import/symbol đọc từ mã nguồn; bổ sung danh sách module không có route. Không chạy kiểm thử trong phiên tài liệu này, không ghi đè các thay đổi E2E đang dở; không commit/push/deploy. Kết quả độc lập ghi ở đầu mục 8.

Brief lịch sử của R0–R1, không cần chạy lại. Khi tái sử dụng, thay đường dẫn nếu checkout thay đổi. Đọc skill `vercel-react-best-practices` cho React, `next-best-practices` cho ranh giới Next, `shadcn` cho UI và `playwright-best-practices` cho E2E. Tách quy ước dự án khỏi các khuyến nghị hiệu năng.

> From DATN read root and frontend AGENTS, vault startup notes, Hop-dong-API-va-frontend, Kiem-thu-va-bang-chung, and frontend/docs/FRONTEND_REFACTOR_PLAN.md. Work only on approved R0 and R1 pilot. Capture baseline first. Limit writes to the shared field and its tests, the two admin product create/edit pages and their related tests. Reuse existing Input, error rendering and RHF/Zod conventions. Preserve DOM IDs, styles, empty vs zero, variant identity, payload, 422 mapping, tenant switching and late responses. No dependencies, config changes, unrelated edits, real integrations, commits, pushes or deploys. Protect existing WIP. Self-review, fix within scope, rerun targeted checks, report changed paths, before/after evidence, exact commands, failures, risks and remaining work. Ask Codex before expanding scope.

**Mẫu cập nhật sau mỗi lát cắt**

```text
Ngày, đợt, người duyệt và phạm vi được duyệt
HEAD trước/sau, nhánh, ID phiên cmdc, file đã chạm, WIP được giữ
Trang đã chuyển hoặc giữ nguyên và lý do
Đối chiếu UI, payload, quyền, tenant, số request và bundle nếu liên quan
Lệnh đã chạy, môi trường, pass/fail/skip, lỗi nền, đường dẫn bằng chứng
Kiểm tra độc lập của Codex, cách quay lui, rủi ro và bước kế tiếp
```

## 9. Phụ lục theo dõi toàn bộ trang

Mỗi đường dẫn tương đối với `src/app/`. Cột C ghi chỉ thị client ở đầu file, API ghi nhận mẫu gọi trực tiếp `api.get/post/put/patch/delete`, T đếm `page*.test.tsx` cùng thư mục. Đây là tín hiệu rà soát tĩnh, không thể suy ra độ bao phủ hay hiệu năng. Số dòng tính cả dòng trống. Cột Kết quả ghi quyết định tách/giữ theo import/symbol đọc từ mã nguồn hiện tại; mỗi dòng là bằng chứng hoặc lý do giữ nguyên. R1 chỉ làm thí điểm, R4 đóng toàn bộ trang sản phẩm. R0, R2, R9 và R10 áp dụng xuyên suốt.

| Đợt | Trang | Dòng | C | API | T | Kết quả |
|---|---|---:|:---:|:---:|---:|---|
| R3 | [`(app)/admin/select-store/page.tsx`](../src/app/%28app%29/admin/select-store/page.tsx) | 78 | ✓ | – | 1 | Tách — page dùng `useAdminAccess`, `StoreCard`. |
| R3 | [`(app)/admin/stores/page.tsx`](../src/app/%28app%29/admin/stores/page.tsx) | 118 | ✓ | ✓ | 0 | Giữ — page nhỏ tự điều phối danh sách/tạo/khóa store, dùng `useAdminAccess`, `StoreManagementActions`, `useAccessToken`, `useStoreStatus` và 1 lời gọi `api.*`. |
| R3 | [`(app)/auth/accept-invitation/page.tsx`](../src/app/%28app%29/auth/accept-invitation/page.tsx) | 5 | – | – | 0 | Tách — wrapper mỏng render `AcceptInvitationForm`. |
| R3 | [`(app)/auth/create-store/page.tsx`](../src/app/%28app%29/auth/create-store/page.tsx) | 5 | – | – | 1 | Tách — wrapper mỏng render `CreateStoreWizard`; các bước/hook ở `features/auth/create-store`. |
| R3 | [`(app)/auth/forgot-password/page.tsx`](../src/app/%28app%29/auth/forgot-password/page.tsx) | 5 | – | – | 0 | Tách — wrapper mỏng render `ForgotPasswordForm`. |
| R3 | [`(app)/auth/login/page.tsx`](../src/app/%28app%29/auth/login/page.tsx) | 5 | – | – | 1 | Tách — wrapper mỏng render `LoginForm`. |
| R3 | [`(app)/auth/register/page.tsx`](../src/app/%28app%29/auth/register/page.tsx) | 5 | – | – | 1 | Tách — wrapper mỏng render `RegisterForm`. |
| R3 | [`(app)/auth/reset-password/page.tsx`](../src/app/%28app%29/auth/reset-password/page.tsx) | 5 | – | – | 0 | Tách — wrapper mỏng render `ResetPasswordForm`. |
| R3 | [`(app)/onboarding/page.tsx`](../src/app/%28app%29/onboarding/page.tsx) | 98 | ✓ | – | 1 | Tách một phần — page giữ điều hướng theo `useAuthMeQuery` và `FirstStoreWelcome`; trạng thái/redirect vẫn tại trang. |
| R3 | [`(app)/subscription/page.tsx`](../src/app/%28app%29/subscription/page.tsx) | 210 | ✓ | ✓ | 1 | Tách một phần — page còn 3 lời gọi `api.*` (plans/state/trial/subscribe), dùng `TrialPlanCard`, `PaidPlanCard`, `ActiveSubscription`, `ConfirmationDialog`, `queryKeys`, `useAccessToken`; giữ điều phối tải/redirect/xác nhận. |
| R3 | [`(marketing)/page.tsx`](../src/app/%28marketing%29/page.tsx) | 214 | – | – | 0 | Giữ — server component landing 215 dòng dùng CSS module `landing.module.css`; không state/API. |
| R4 | [`(app)/admin/announcements/page.tsx`](../src/app/%28app%29/admin/announcements/page.tsx) | 60 | ✓ | – | 1 | Tách — dùng `AnnouncementsList`, `useAnnouncements`, hằng `FOCUS`. |
| R4 | [`(app)/admin/apps/page.tsx`](../src/app/%28app%29/admin/apps/page.tsx) | 20 | – | – | 0 | Giữ — trang tĩnh thông báo kho ứng dụng trống, không state/API. |
| R4 | [`(app)/admin/attributes/page.tsx`](../src/app/%28app%29/admin/attributes/page.tsx) | 14 | ✓ | – | 0 | Tách — wrapper mỏng dùng `SpecTemplateManager`, `useProductSpecTemplateCatalog`. |
| R4 | [`(app)/admin/categories/page.tsx`](../src/app/%28app%29/admin/categories/page.tsx) | 288 | ✓ | ✓ | 1 | Tách một phần — dùng `CategoryTreeTable`, `CategoryFormDialog`, `useCategoriesList`; page còn 4 lời gọi `api.*` (upload media/create/update/delete) và orchestration form. |
| R4 | [`(app)/admin/customers/page.tsx`](../src/app/%28app%29/admin/customers/page.tsx) | 54 | ✓ | – | 0 | Tách — `CustomersSummaryCards`, `CustomersSearchBar`, `CustomersTable`, `useCustomersList`, `PageHeader`. |
| R4 | [`(app)/admin/discounts/page.tsx`](../src/app/%28app%29/admin/discounts/page.tsx) | 56 | ✓ | – | 1 | Tách — `DiscountsTable`, `DiscountCreateDialog`, `useDiscounts`, `Input`. |
| R4 | [`(app)/admin/inventory/page.tsx`](../src/app/%28app%29/admin/inventory/page.tsx) | 77 | ✓ | – | 1 | Tách — `InventoryLevelsPanel`, `InventoryAdjustDialog`, `useInventoryLevels`, `useInventoryAdjustment`. |
| R4 | [`(app)/admin/locations/page.tsx`](../src/app/%28app%29/admin/locations/page.tsx) | 219 | ✓ | ✓ | 1 | Tách một phần — dùng `LocationsTable`, `LocationFormDialog`, `useLocationsList`, `provinces`; page còn 1 lời gọi `api.post` và giữ form/address state. |
| R4 | [`(app)/admin/media/page.tsx`](../src/app/%28app%29/admin/media/page.tsx) | 84 | ✓ | – | 1 | Tách — `MediaGrid`, `MediaRenameDialog`, `useMediaLibrary`. |
| R4 | [`(app)/admin/notifications/page.tsx`](../src/app/%28app%29/admin/notifications/page.tsx) | 49 | ✓ | – | 1 | Tách — page gate `useAdminAccess` + `NotificationsInbox`. |
| R4 | [`(app)/admin/orders/[identifier]/page.tsx`](../src/app/%28app%29/admin/orders/%5Bidentifier%5D/page.tsx) | 96 | ✓ | – | 1 | Tách — `OrderDetailHeader`, `OrderItemsPanel`, `OrderSidePanels`, `useOrderDetail`, `useOrderReturnEvidence`, `CodEvidenceDialog`. |
| R4 | [`(app)/admin/orders/page.tsx`](../src/app/%28app%29/admin/orders/page.tsx) | 34 | ✓ | – | 1 | Tách — page gate `useAdminAccess` + `AdminOrdersContent`. |
| R4 | [`(app)/admin/page.tsx`](../src/app/%28app%29/admin/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper mỏng `DashboardPageContent`. |
| R4 | [`(app)/admin/products/[identifier]/page.tsx`](../src/app/%28app%29/admin/products/%5Bidentifier%5D/page.tsx) | 249 | ✓ | – | 1 | Tách một phần — dùng `ProductCoreFields`, `ProductVariantsSection`, `ProductSpecsSection`, `ProductImagesField`, `ProductFormSection`, `useProductForm`, `useEditProductData`, `useUpdateProductSubmit`, `useProductGallery`; page giữ orchestration/JSX. |
| R4 | [`(app)/admin/products/new/page.tsx`](../src/app/%28app%29/admin/products/new/page.tsx) | 162 | ✓ | – | 1 | Tách một phần — dùng các section sản phẩm chung, `useNewProductImages`, `useCreateProductSubmit`, `useProductForm`; page giữ orchestration/JSX. |
| R4 | [`(app)/admin/products/page.tsx`](../src/app/%28app%29/admin/products/page.tsx) | 47 | ✓ | – | 0 | Tách — `ProductListTable`, `useProductList`. |
| R4 | [`(app)/admin/reviews/page.tsx`](../src/app/%28app%29/admin/reviews/page.tsx) | 45 | ✓ | – | 0 | Tách — `ReviewsTable`, `useReviews`. |
| R4 | [`(app)/admin/staff/page.tsx`](../src/app/%28app%29/admin/staff/page.tsx) | 74 | ✓ | – | 1 | Tách — `StaffInviteForm`, `StaffMembersList`, `StaffInvitationsList`, `useStaff`. |
| R4 | [`(app)/admin/subscription/page.tsx`](../src/app/%28app%29/admin/subscription/page.tsx) | 62 | ✓ | – | 1 | Tách — page gate `useAdminAccess`, `useAccessToken` + `SubscriptionBillingPanel`. |
| R4 | [`(app)/admin/support-tickets/[ticketId]/page.tsx`](../src/app/%28app%29/admin/support-tickets/%5BticketId%5D/page.tsx) | 115 | ✓ | – | 0 | Tách — `SupportTicketMessages`, `SupportTicketReplyForm`, `useSupportTicketDetail`. |
| R4 | [`(app)/admin/support-tickets/page.tsx`](../src/app/%28app%29/admin/support-tickets/page.tsx) | 84 | ✓ | – | 1 | Tách — `SupportTicketCreateForm`, `SupportTicketHistory`, `useSupportTickets`. |
| R4 | [`(app)/admin/variant-attributes/page.tsx`](../src/app/%28app%29/admin/variant-attributes/page.tsx) | 93 | ✓ | – | 1 | Tách — `VariantAttributesTable`, `AttributeFormDialog`, `AttributeValuesDialog`, `useVariantAttributes`; page giữ gate. |
| R5 | [`(app)/superadmin/analytics/page.tsx`](../src/app/%28app%29/superadmin/analytics/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `AnalyticsPage`. |
| R5 | [`(app)/superadmin/announcements/page.tsx`](../src/app/%28app%29/superadmin/announcements/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `AnnouncementsList`. |
| R5 | [`(app)/superadmin/apps/page.tsx`](../src/app/%28app%29/superadmin/apps/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `AppsList`. |
| R5 | [`(app)/superadmin/audit-logs/page.tsx`](../src/app/%28app%29/superadmin/audit-logs/page.tsx) | 23 | ✓ | – | 0 | Tách — `AuditLogsList`, `AuditLogsFallback`. |
| R5 | [`(app)/superadmin/backups/page.tsx`](../src/app/%28app%29/superadmin/backups/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `BackupsList`. |
| R5 | [`(app)/superadmin/components/page.tsx`](../src/app/%28app%29/superadmin/components/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `ComponentsList`. |
| R5 | [`(app)/superadmin/coupons/page.tsx`](../src/app/%28app%29/superadmin/coupons/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `CouponsList`. |
| R5 | [`(app)/superadmin/domains/page.tsx`](../src/app/%28app%29/superadmin/domains/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `DomainsList`. |
| R5 | [`(app)/superadmin/feature-flags/page.tsx`](../src/app/%28app%29/superadmin/feature-flags/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `FeatureFlagsList`. |
| R5 | [`(app)/superadmin/invoices/page.tsx`](../src/app/%28app%29/superadmin/invoices/page.tsx) | 19 | ✓ | – | 1 | Tách — `InvoiceList`, `InvoicesFallback`; dialog tạo/thanh toán/hoàn tiền/đối soát ở `features/superadmin/invoices`. |
| R5 | [`(app)/superadmin/page.tsx`](../src/app/%28app%29/superadmin/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `DashboardPage`. |
| R5 | [`(app)/superadmin/payments/page.tsx`](../src/app/%28app%29/superadmin/payments/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `PaymentsPage` (feature `superadmin/payments`). |
| R5 | [`(app)/superadmin/plans/page.tsx`](../src/app/%28app%29/superadmin/plans/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `PlansList`. |
| R5 | [`(app)/superadmin/resource-usage/page.tsx`](../src/app/%28app%29/superadmin/resource-usage/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `ResourceUsagePage`. |
| R5 | [`(app)/superadmin/roles/page.tsx`](../src/app/%28app%29/superadmin/roles/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `RolesPage`. |
| R5 | [`(app)/superadmin/security/page.tsx`](../src/app/%28app%29/superadmin/security/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `SecurityPage`. |
| R5 | [`(app)/superadmin/settings/page.tsx`](../src/app/%28app%29/superadmin/settings/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `SettingsPage`. |
| R5 | [`(app)/superadmin/subscriptions/page.tsx`](../src/app/%28app%29/superadmin/subscriptions/page.tsx) | 32 | ✓ | – | 0 | Tách một phần — dùng `SubscriptionsList`, `SubscriptionsFallback`, `FilterValue`; page giữ query/filter glue. |
| R5 | [`(app)/superadmin/support-access/[sessionId]/page.tsx`](../src/app/%28app%29/superadmin/support-access/%5BsessionId%5D/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `SupportWorkspaceView`. |
| R5 | [`(app)/superadmin/support-access/page.tsx`](../src/app/%28app%29/superadmin/support-access/page.tsx) | 20 | ✓ | – | 1 | Tách — `SupportAccessList`, `SupportAccessFallback`. |
| R5 | [`(app)/superadmin/support-tickets/[ticketId]/page.tsx`](../src/app/%28app%29/superadmin/support-tickets/%5BticketId%5D/page.tsx) | 11 | ✓ | – | 0 | Tách — wrapper `TicketDetailView`. |
| R5 | [`(app)/superadmin/support-tickets/page.tsx`](../src/app/%28app%29/superadmin/support-tickets/page.tsx) | 20 | ✓ | – | 0 | Tách — `SupportTicketsList`, `SupportTicketsFallback`. |
| R5 | [`(app)/superadmin/system-health/page.tsx`](../src/app/%28app%29/superadmin/system-health/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `SystemHealthPage`. |
| R5 | [`(app)/superadmin/templates/page.tsx`](../src/app/%28app%29/superadmin/templates/page.tsx) | 7 | ✓ | – | 0 | Tách — wrapper `TemplatesList`. |
| R5 | [`(app)/superadmin/tenants/[tenantId]/page.tsx`](../src/app/%28app%29/superadmin/tenants/%5BtenantId%5D/page.tsx) | 11 | ✓ | – | 0 | Tách — wrapper `TenantDetailView`. |
| R5 | [`(app)/superadmin/tenants/page.tsx`](../src/app/%28app%29/superadmin/tenants/page.tsx) | 23 | ✓ | – | 1 | Tách — `TenantsList`, `TenantsFallback`. |
| R5 | [`(app)/superadmin/transactions/page.tsx`](../src/app/%28app%29/superadmin/transactions/page.tsx) | 23 | ✓ | – | 1 | Tách — `TransactionsList`, `TransactionsFallback`. |
| R5 | [`(app)/superadmin/users/[userId]/page.tsx`](../src/app/%28app%29/superadmin/users/%5BuserId%5D/page.tsx) | 11 | ✓ | – | 0 | Tách — wrapper `UserDetailView`. |
| R5 | [`(app)/superadmin/users/page.tsx`](../src/app/%28app%29/superadmin/users/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `UsersList`. |
| R6 | [`(storefront)/[store]/[slug]/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/%5Bslug%5D/page.tsx) | 51 | – | – | 1 | Giữ — server component dùng `StorefrontPageChrome`, `SitePageRenderer`, `getPublishedSitePage`, `generateMetadata`. |
| R6 | [`(storefront)/[store]/account/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/account/page.tsx) | 149 | ✓ | – | 1 | Tách một phần — `AccountSidebar`, `AccountOrdersPanel`, `AccountProfilePanel`, `AccountAddressPanel`, `PaymentNoticesPanel`; page giữ tab/session khách (`CustomerAuthProvider`, `CustomerLoginProvider`). |
| R6 | [`(storefront)/[store]/cart/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/cart/page.tsx) | 247 | ✓ | – | 1 | Tách một phần — dùng `StoreHeader`, `CartDrawer`, `useCartQuery`, `useCartLineActions`, `cart-math`, `useStorefrontSuspension`; page giữ ghép bố cục/JSX giỏ. |
| R6 | [`(storefront)/[store]/collections/[slug]/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/collections/%5Bslug%5D/page.tsx) | 53 | – | – | 1 | Giữ — server component dùng `CollectionLayoutProvider`, `SitePageRenderer`, `getPublishedSitePage`, `isUsableLayoutPage`, `CollectionFallbackPage`. |
| R6 | [`(storefront)/[store]/collections/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/collections/page.tsx) | 5 | – | – | 0 | Giữ — server page 6 dòng chỉ `redirect('/collections/all')`. |
| R6 | [`(storefront)/[store]/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/page.tsx) | 42 | – | – | 1 | Giữ — server component dùng `StorefrontPageChrome`, `StorefrontFallback`, `SitePageRenderer`, `getPublishedSitePage`, `categoriesBeforeProducts`, `generateMetadata`. |
| R6 | [`(storefront)/[store]/policies/[slug]/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/policies/%5Bslug%5D/page.tsx) | 38 | – | – | 1 | Giữ — server component dùng `StorefrontPageChrome`, `SitePageRenderer`, `getPublishedSitePage`, metadata. |
| R6 | [`(storefront)/[store]/products/[identifier]/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/products/%5Bidentifier%5D/page.tsx) | 51 | – | – | 2 | Giữ — server component dùng `ProductLayoutProvider`, `SitePageRenderer`, `getPublishedProductLayout`, `isUsableLayoutPage`, `ProductDetailFallback`. |
| R7 | [`(app)/admin/payments/cod/page.tsx`](../src/app/%28app%29/admin/payments/cod/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `CodSettlementPage` (các section/hook COD ở feature). |
| R7 | [`(app)/admin/payments/page.tsx`](../src/app/%28app%29/admin/payments/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `PaymentsOverviewPage`. |
| R7 | [`(app)/admin/payments/reconciliations/page.tsx`](../src/app/%28app%29/admin/payments/reconciliations/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `ReconciliationsPage`. |
| R7 | [`(app)/admin/payments/refunds/page.tsx`](../src/app/%28app%29/admin/payments/refunds/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `RefundsPage`. |
| R7 | [`(app)/admin/payments/report/page.tsx`](../src/app/%28app%29/admin/payments/report/page.tsx) | 7 | ✓ | – | 1 | Tách — wrapper `PaymentReportPage`. |
| R7 | [`(storefront)/[store]/checkout/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/checkout/page.tsx) | 19 | ✓ | – | 1 | Tách — wrapper `CheckoutView`. |
| R7 | [`(storefront)/[store]/checkout/payment/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/checkout/payment/page.tsx) | 19 | ✓ | – | 1 | Tách — dùng `PaymentStatusContent`, `PaymentLoading`. |
| R7 | [`(storefront)/[store]/checkout/success/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/checkout/success/page.tsx) | 19 | ✓ | – | 1 | Tách — wrapper `SuccessContent`. |
| R7 | [`(storefront)/[store]/checkout/vnpay-return/page.tsx`](../src/app/%28storefront%29/%5Bstore%5D/checkout/vnpay-return/page.tsx) | 19 | ✓ | – | 1 | Tách — wrapper `VNPayReturnContent`. |
| R8 | [`(app)/admin/online-store/page.tsx`](../src/app/%28app%29/admin/online-store/page.tsx) | 116 | ✓ | – | 0 | Giữ — page 117 dòng dùng `useAdminAccess` + state `previewKey`; chủ yếu là khung iframe/link xem trước, ít logic nghiệp vụ. |
| R8 | [`(app)/admin/online-store/pages/[slug]/page.tsx`](../src/app/%28app%29/admin/online-store/pages/%5Bslug%5D/page.tsx) | 11 | – | – | 0 | Tách — wrapper `PageEditorLoader` nhận `slug` và tải editor động. |
| R8 | [`(app)/admin/online-store/pages/page.tsx`](../src/app/%28app%29/admin/online-store/pages/page.tsx) | 235 | ✓ | – | 2 | Tách một phần — dùng `AdvancedLayoutsSection`, `CreatePagePanel`, `DefaultPageCard`, `LayoutCard`, `PageStatus`, `useCreatePageForm`, `useLayoutCreation`, `useSitePageCatalog`, `online-store-pages-model`; page giữ composition/JSX. |

### Module không có route (ghi nhận tại cây hiện tại)

- `src/components/form/`: `Field.tsx`, `FormInput.tsx`, `FormTextarea.tsx`, `FormSelect.tsx`, `FormCheckbox.tsx`, `FormFieldError.tsx` (+ test); `src/components/ui/input.tsx`, `textarea.tsx` có variant tương thích và test liên quan.
- `src/hooks/`: `use-debounced-value.ts` (+ test), được `HeaderSearch` và `ProductSearch` dùng.
- `src/lib/`: `query-keys.ts`, `query-results.ts`, `admin-queries.ts`, `auth-queries.ts`, `superadmin-queries.ts` (+ test); các schema, envelope, format và API client hiện có giữ vai trò cũ. `queries.ts`/`queries.test.tsx` cũ đã được thay trong cây làm việc.
- `src/features/`: query theo miền (`address`, `admin`, `auth`, `cart`, `catalog`, `checkout`, `customer-orders`, `superadmin`) và component/hook/type theo miền: `admin/{announcements,categories,customers,dashboard,discounts,inventory,locations,media,notifications,orders,payments/{cod,reconciliations,refunds,report},product-spec-templates,products,reviews,staff,subscription,support-tickets,variant-attributes}`, `auth/create-store`, `storefront/{account,cart,collections,home,product}`, `checkout/{payment,success,vnpay-return}`, `superadmin/{analytics,announcements,apps,audit-logs,backups,components,coupons,dashboard,domains,feature-flags,invoices,payments,plans,resource-usage,roles,security,settings,subscriptions,support-access,support-tickets,system-health,templates,tenants,transactions,users}`.
- Route-local modules: `app/(app)/admin/online-store/pages/{AdvancedLayoutsSection,CreatePagePanel,DefaultPageCard,LayoutCard,PageStatus,online-store-pages-model,useCreatePageForm,useLayoutCreation,useSitePageCatalog}.ts(x)`, `app/(app)/admin/online-store/pages/[slug]/PageEditorLoader.tsx`, `app/(app)/admin/select-store/StoreCard.tsx`, `app/(app)/subscription/{ActiveSubscription,ConfirmationDialog,PaidPlanCard,TrialPlanCard,subscriptionTypes}`, `app/(marketing)/landing.module.css`, `app/(storefront)/[store]/collections/[slug]/CollectionFallbackPage.tsx`, `app/(storefront)/[store]/products/[identifier]/ProductDetailFallback.tsx`.
- `src/components/`: `admin/{AdminFormDialog,AdminQuickSearch,adminButtonStyles,adminNav,AdminAccessProvider,AdminHeader,AdminSidebar,...}`, `storefront/{HeaderSearch,StoreHeader,StoreHeaderCategoryNav,StoreHeaderMobileMenu,CartDrawer,...}`, `superadmin/{SuperAdminHeader,BillingOperationsSection,UserAccountModal,ui}`, `address/AddressFields`, `providers/QueryProvider`, `ui/*`; test đặt kế bên (`AdminFormDialog.test.tsx`, `AdminQuickSearch.test.tsx`, `ui.test.tsx`...).
- `src/page-builder/`: `editor/{PageEditor,page-editor-model,usePageEditorDraft,usePageEditorHistory,usePageEditorPreview,usePageEditorPublish,usePageEditorSession,usePageEditorViewport,EditorNotices,HistoryPanel,TemplatePanel,ThemeKitPanel,editor-types,editor-viewports}` (+ test), `config/{puck.config,render.config}` (+ test), `extra/{config,render,fields,presets,product-layouts,blocks/*}`, `components/*`, `fields/*`, `renderer/SitePageRenderer`, `services/site-pages*`, `product/*`.
- `src/middleware.ts` (+ `middleware.test.ts`) giữ routing host; các file test/fixture/automation ngoài route không bị đổi bởi tài liệu này.
