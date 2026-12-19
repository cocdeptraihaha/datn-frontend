# UI and form component inventory (R0 / R2)

Snapshot: 19/12/2026, current frontend working tree. Scope of this inventory:
`src/components/ui`, `src/components/form`, admin dialogs (excluding COD and order
detail), shared RHF consumers under `src/features/admin/products`, plus read-only
context from `AdminUI.tsx`, `superadmin/ui.tsx`, `components.json`,
`src/app/globals.css`, `superadmin-shell.module.css` and source-check tests.

Consumer counts below come from a read-only scan of non-test `src/**/*.ts(x)` files
for `@/components/ui/<name>` / `@/components/form/<name>` imports.

## R0 checklist items

- `components.json`: shadcn `style: "default"`, `tailwind.css` at
  `src/app/globals.css`, `baseColor: "slate"`, `cssVariables: true`, aliases
  `@/components/ui`, `@/lib/utils`, `@/hooks`. No shadcn overwrite commands run.
- `globals.css`: Tailwind theme colors are wired to `--app-*` custom properties
  (`--color-primary`, `--color-ring`, `--color-card`, `--color-popover`,
  `--color-border`, `--color-input`, `--color-muted`, `--color-accent`,
  danger/success/warning/info sets). Light tokens live at `:root` (`--app-canvas`,
  `--app-card`, `--app-popover`, `--app-input`, `--app-border`, `--app-muted`,
  `--app-muted-foreground`, `--app-accent`, `--app-primary`, `--app-focus`,
  `--app-overlay`, status pairs, sidebar/grid). Dark tokens live under
  `html[data-app-theme="dark"]`. `.admin-shell` applies canvas/text/card rules and
  selection/scrollbar theming. `--sa-*` tokens are **not** in `globals.css`.
- `superadmin-shell.module.css`: defines `--sa-bg`, `--sa-panel`,
  `--sa-panel-raised`, `--sa-border`, `--sa-text`, `--sa-muted`, `--sa-accent`,
  `--sa-accent-strong`, `--sa-on-accent`, `--sa-warning`, `--sa-danger` on `.shell`
  (dark default, `html[data-app-theme="light"]` override). It also remaps shared
  `--app-*` tokens to `--sa-*` values for shared primitives rendered inside the
  superadmin shell. There is no `--sa-overlay` token.
- `AdminUI.tsx`: `PageHeader`, `AdminCard`, `SectionCard`, `Sparkline`, `StatCard`,
  `StatusPill`, `EmptyState`; all use `--app-*` tokens. 28 non-test files import it
  (merchant admin pages plus feature modules under `src/features/admin`).
- `superadmin/ui.tsx`: `PageHeader`, `Panel`, `Notice`, `StatusBadge`, `KpiCard`,
  `LoadingBlock`, `EmptyBlock`, `ErrorBlock`, `ApiUnavailableBlock`,
  `AccessDeniedBlock`, `RetryButton`, `SaPagination`, `Modal`, `ConfirmDialog`,
  `FieldError`, `SaField`, `TableShell`, `ResourceTable`, and `SA_*` class
  constants (`SA_FOCUS`, `SA_PANEL`, `SA_BTN`, `SA_BTN_SECONDARY`, `SA_BTN_DANGER`,
  `SA_LINK`, `SA_INPUT`, `SA_SELECT`, `SA_LABEL`, `SA_TH`, `SA_TD`, `SA_MUTED`).
  85 non-test files import it. Tokens are `--sa-*`; the overlay class in `Modal` is
  hard-coded `bg-black/60 backdrop-blur-sm` (no `--sa-overlay`).
- Source-check tests:
  - `src/components/admin/admin-theme-source.test.ts` scans admin pages,
    `src/features/admin`, admin components and form components for fixed palette
    utilities and raw colors; checks `AdminShell`/`AdminHeader`/`AdminSidebar`
    token wiring; checks form `Field`/`FormFieldError` tokens; checks `button`,
    `input`, `badge`, `table`, `dropdown-menu` contain `var(--app-`; checks
    `dialog.tsx`, `textarea.tsx`, `app-theme.tsx` contain `html:has(.admin-shell)`.
  - `src/components/admin/admin-theme-regression.test.tsx` covers status badge
    token mapping and persisted theme toggle.
  - Colocated behavior tests: `FormInput`, `FormTextarea`, `FormSelect`,
    `FormCheckbox`, `textarea`, `ModalOverlay`, `AdminFormDialog`,
    `PaymentReconciliationDetail`, `RefundActionDialog`, product/order/admin tests.

## `src/components/ui` inventory

| Component | Variants / tokens | Actual consumers (non-test) | Differences / notes |
|---|---|---|---|
| `input.tsx` | `default` (h-10, rounded-md, ring-offset, disabled styles), `field` (shares `APP_FIELD_CONTROL_CLASS`), `compact` (text-xs, px-2.5 py-1.5, rounded) | 5 files: `FormInput`, admin discounts page, `CustomersSearchBar`, `DiscountCreateDialog`, `MediaRenameDialog` | `field` differs from `default`: no fixed height/ring-offset, uses `focus:ring-2` only (no `focus:border`, no `disabled:` class). `compact` has no focus ring/disabled class. |
| `textarea.tsx` | `default` (shadcn base + `[html:has(.admin-shell)_&]` overrides, min-h-[80px]), `field` (dialog textarea: `focus:border` + `focus:ring-2` + `disabled:opacity-60`), `adminField` (shares `APP_FIELD_CONTROL_CLASS`) | 5 files: `FormTextarea`, `OrderInvoicePanel`, `OrderRefundPanel`, `RefundActionDialog`, `ProductReviews` | `field` and `adminField` are distinct: `field` has `focus:border-[var(--app-focus)] focus:outline-none` and `disabled:opacity-60`; `adminField` matches `Input.field` exactly. `default` has no explicit focus:ring but keeps `focus-visible` ring + admin-shell override. |
| `select.tsx` | Native `select`; applies `APP_FIELD_CONTROL_CLASS` | 1 direct import: `FormSelect` | New shared primitive for the compatible RHF category select; no unused variants. No `default`/compact variant because no second compatible consumer. |
| `dialog.tsx` | Radix `Dialog` primitives; overlay `bg-black/80` with admin-shell `--app-overlay`; content `bg-background` with admin-shell border/popover/text/focus overrides; close button `sr-only` "Close" | 9 files: `CustomerDetailDialog`, `ProductSpecTemplateControls`, `StoreManagementActions`, storefront `CustomerLoginDialog`, admin feature dialogs, account orders panel | Handles Escape and focus restore through Radix. Not used by the custom `ModalOverlay` dialogs. |
| `ModalOverlay.tsx` | Backdrop `<div>` with `fixed inset-0 z-50 flex items-center justify-center p-4`; closes on backdrop `mousedown` only | 10 files: `AdminFormDialog`, `CodEvidenceDialog`, `OrderDetailDialog`, `PaymentReconciliationDetail`, `superadmin/ui` Modal, feature dialogs (category, inventory, location, variant attributes) | No Escape/focus trap/focus restore in the base component; `AdminFormDialog` and `PaymentReconciliationDetail` add their own. Caller supplies overlay color (`--app-overlay` or `bg-black/60`). |
| `button.tsx` | `cva`: variants `default`, `destructive`, `outline`, `secondary`, `ghost`, `link`; sizes `default`, `sm`, `lg`, `icon`; tokens `--app-*` | 5 files: `CustomersSearchBar`, `CustomersTable`, `DiscountCreateDialog`, `DiscountsTable`, `MediaRenameDialog` | Admin payment dialogs still use raw class strings / `adminButtonStyles.ts` (`ADMIN_ACTION_*`), not this `Button`. |
| `badge.tsx` | `cva`: `default`, `secondary`, `destructive`, `outline`, `success`; `--app-*` tokens | 1 file: `DiscountsTable` | Merchant admin also uses `StatusPill` (AdminUI), `OrderStatusBadges` and superadmin `StatusBadge` (`--sa-*`); token families remain separate. |
| `table.tsx` | `Table` primitives; `--app-border`, `--app-muted`, `--app-accent`, `--app-muted-foreground` | 1 file: `DiscountsTable` | Superadmin tables use `TableShell` + raw `<table>` (`--sa-*`), not this primitive. |
| `dropdown-menu.tsx` | Radix wrapper; `--app-popover`, `--app-border`, `--app-accent`, `--app-focus` | 2 files: `AdminStoreMenu`, `OrderNotificationBell` | Uses Radix portal; no raw palette in checked source. |
| `star-rating.tsx` | Hard-coded `fill-yellow-400 text-yellow-400` / `fill-muted text-muted` | 1 file: `ProductReviews` (storefront) | Not on semantic `--app-*` tokens; left unchanged (storefront, out of R2 edit scope). |
| `app-theme.tsx` / `AppThemeSync.tsx` | Theme provider, toggle, storage key `app-theme`, `THEME_EVENT`, storage + `matchMedia` listener cleanup, `html:has(.admin-shell)` focus override | `app-theme`: 5 files; `AppThemeSync`: app layout | Toggle retains `text-muted-foreground` / `hover:bg-muted` base classes plus admin-shell focus override. |

`field-control.ts` was added to hold `APP_FIELD_CONTROL_CLASS`; `input.field`,
`textarea.adminField` and `select` all use it so the field-control style has one
source while preserving the exact class strings of existing consumers.

## `src/components/form` inventory

| Component | Behavior / tokens | Actual consumers (non-test) | Notes |
|---|---|---|---|
| `Field.tsx` | Renders `<div>`, `<label htmlFor>`, children, optional hint (`{id}-hint`), `FormFieldError` (`{id}-error`). Appends ` *` when `required` and label lacks it. `FIELD_LABEL_CLASS` = uppercase semibold, `FIELD_COMPACT_LABEL_CLASS` = 11px medium. `--app-muted-foreground` | Used by `FormInput`, `FormTextarea`, `FormSelect` (relative imports) | Shared label/hint/error wiring. |
| `FormFieldError.tsx` | `<p id role="alert">` only when message exists; `--app-danger` | 1 direct import: `admin/FormFieldError` shim (plus `Field`) | `components/admin/FormFieldError.tsx` re-exports this module for compatibility. |
| `FormInput.tsx` | RHF `UseFormRegisterReturn`; explicit or generated stable id; `aria-invalid` only on error; `aria-describedby` joins hint/error; variants `field`/`compact`; passes ref/name/onChange/onBlur | 2 files: `ProductCoreFields`, `ProductVariantRow` | Nested paths are used by `ProductVariantRow` (`variants.${index}.sku/price/stock_quantity`). |
| `FormTextarea.tsx` | Same RHF/ARIA wiring; default `textareaVariant="field"`, accepts `adminField` | 1 file: `ProductCoreFields` (`adminField`) | `adminField` matches `Input.field`; dialog textareas use `Textarea.field` directly (local state, not RHF). |
| `FormSelect.tsx` | Same RHF/ARIA wiring; native `Select` with `APP_FIELD_CONTROL_CLASS`; optional hint/error/classes | 1 file: `ProductCoreFields` (`category_id`) | Replaces raw category `<select>`; DOM/classes unchanged when no error; renders error alert when `category_id` error exists. |
| `FormCheckbox.tsx` | RHF checkbox; inline `<label>` wraps checkbox + label text; default label/input classes match the existing product toggle; error connected via `aria-describedby` only when present | 1 file: `ProductVariantsSection` (`hasVariants`) | Single compatible consumer; adopted without a wrapper `<div>` so the `action` slot layout is unchanged. No checkbox group abstraction added. |

Not extracted (no compatible shared consumer inside allowed scope):
- `ProductVariantRow` attribute `<select>` is controlled via `value/onChange` +
  `setValue` and uses a compact style (`text-xs ... rounded px-2 py-1 bg-...`),
  different from `APP_FIELD_CONTROL_CLASS`; kept as-is.
- `ProductSpecsSection` RHF `specs.${idx}.key/value` rows are compact, unlabeled
  inputs without error slots; kept as-is.
- `ProductListTable` search input and category filter are intentionally light
  filters (not RHF; filter select has `focus:border` and no `w-full`), kept as-is.
- `ProductSpecTemplateControls` uses a local `inputClass` for RHF name/labels;
  its edit textarea is `rounded-md px-2 py-1.5` and differs from both shared
  textarea variants; kept as-is to avoid styling changes.
- `PaymentReconciliationDetail` inner controls use `--app-border` without focus
  rings; not compatible with field controls; kept as-is.

## Admin dialog inventory (excluding COD and order detail)

| Dialog | Shell / tokens | Keyboard, focus, cancel, busy | Tests today |
|---|---|---|---|
| `AdminFormDialog.tsx` | `ModalOverlay` `z-[70] bg-[var(--app-overlay)] backdrop-blur-sm`; panel `--app-popover`, `--app-border`, p-5, max-w-md, close `aria-label="Đóng"` | Escape closes unless busy; focuses first field (or close button/panel) on mount; restores focus on unmount; backdrop/close blocked while busy. Consumers own submit double-click guards. | `AdminFormDialog.test.tsx` added cases for Escape, busy Escape/backdrop/close, focus move + restore, non-Escape keys, title/aria. |
| `OrderInvoicePanel.tsx` (void dialog) | Uses `AdminFormDialog`; dialog-specific panel classes unchanged | Double-click issue test exists; void requires reason; busy blocks close; form fields `Textarea.field` | `OrderInvoicePanel.test.tsx` |
| `OrderRefundPanel.tsx` (refund dialog) | Uses `AdminFormDialog` with `max-h-[90vh] overflow-y-auto` | Validation and 422 mapping preserve dialog; double-click needs explicit test (already pending) | `OrderRefundPanel.test.tsx` |
| `RefundActionDialog.tsx` | Uses `AdminFormDialog` with `max-h-[90vh] overflow-y-auto`; inline button classes kept because hover/disabled classes differ | Cancel closes without post; Escape closes; pending blocks Escape and repeated submit; 422 mapped inline | `RefundActionDialog.test.tsx` added (cancel, double-click, pending Escape, 422). |
| `PaymentReconciliationDetail.tsx` | Custom `ModalOverlay` max-w-3xl, `--app-card`, shadow-xl, h2 title; inner controls use modal-specific classes | Escape listener existing; added panel focus on mount and focus restore on unmount. Load/error/empty/retry states present. Cancel button not present (close X only). | `PaymentReconciliationDetail.test.tsx` added (title label, focus, Escape, restore). |
| `CustomerDetailDialog.tsx` | Radix `Dialog` max-w-[560px], loading spinner, `StatusPill` | Escape/focus restore provided by Radix; loading state only; no cancel/submit | No dialog-behavior test in this slice. |
| `StoreManagementActions.tsx` | Radix `Dialog`; manual `onCloseAutoFocus` returns focus to trigger; rename/delete forms; pending disables buttons | Escape/backdrop via Radix; pending guard in submit; cancel button closes without request | No component test file in this slice. |
| `ProductSpecTemplateControls.tsx` | Radix `Dialog` picker; inline edit/delete sections; RHF template schema; nested validation (labels) | Escape/focus via Radix; parent-form CSS/DOM preserved; Enter submit guarded; cancel actions present | `ProductSpecTemplateControls.test.tsx` (validation, Enter save, parent form isolation). |

Excluded from consolidation by brief: `CodEvidenceDialog.tsx` (z-[60], p-6,
absolute close, text-lg title, RHF COD form) and `OrderDetailDialog.tsx` (z-50,
max-w-2xl, own header/layout). Their existing tests remain unchanged.

## `features/admin/products` shared RHF fields

| File | Fields | Shared primitives used | Not shared / reason |
|---|---|---|---|
| `ProductCoreFields.tsx` | name, category, brand, base_price, slug, description | `FormInput` (4), `FormSelect` (category), `FormTextarea` (description, `adminField`) | — |
| `ProductVariantsSection.tsx` | `hasVariants` checkbox | `FormCheckbox` | Checkbox has one consumer in scope; no group abstraction. |
| `ProductVariantRow.tsx` | nested `variants.${index}.sku/price/stock_quantity`, attribute selects | `FormInput` (compact, nested paths/errors) | Attribute select is controlled via `setValue` with compact styling; kept raw. |
| `ProductSpecsSection.tsx` | nested `specs.${index}.key/value` | — | Row inputs are compact, unlabeled, no error slots; kept raw. |
| `ProductListTable.tsx` | search input, category filter | — | Kept as light filters per plan (not converted to RHF). |
| `ProductImagesField.tsx` | file input/upload button | — | File control, not a text/select/checkbox field. |

## Nested validation and behavior coverage added

- `ProductVariantRow.test.tsx` verifies nested RHF error objects map only to the
  matching row (`variant-0-sku-error`, `variant-0-price-error`), preserve nested
  `variants.N.*` names, and leave row 1 untouched.
- `FormSelect.test.tsx` covers registration/submit value, exact shared field class,
  hint/error ARIA ids and `role="alert"`.
- `FormCheckbox.test.tsx` covers registration/boolean submit value, inline label
  layout classes, and conditional error ARIA.
- Dialog keyboard/focus/cancel/double-click coverage is listed in the dialog table.
- Existing `lib/form-validation.test.ts` continues to cover nested
  `shipping_address.*` mapping; no changes made there.

## Verification status and open items

- Verified in the final local batch (see plan section 8): TypeScript, ESLint and Vitest for
  `components/form`, `components/ui`, `components/admin` dialog tests and
  `features/admin/products`.
- Styling: no class changes to existing rendered components; `input.field`,
  `textarea.adminField`, `select`, and `FormSelect` share the exact prior
  `APP_FIELD_CONTROL_CLASS` string. `ProductCoreFields` category markup is
  DOM-equivalent when no error is present; error alert appears only if
  `errors.category_id` exists.
- Remaining gaps for later R2/section-7 review:
  - `StoreManagementActions`, `CustomerDetailDialog` and
    `ProductSpecTemplateControls` rely on Radix Dialog behavior; no dedicated
    keyboard/focus/cancel tests were added here.
  - `OrderRefundPanel` double-click guard is implemented but lacks a dedicated
    test in this slice (its existing tests cover validation/422/hide states).
  - Superadmin `Modal` overlay uses raw `bg-black/60`; introducing `--sa-overlay`
    would be a styling change and was not done.
  - `star-rating.tsx` uses fixed yellow/muted utilities (storefront only); left
    unchanged to avoid styling edits.
  - `components/ui/dialog.tsx` close button screen-reader label is English
    (`Close`) while admin custom dialogs use `Đóng`; left unchanged.
