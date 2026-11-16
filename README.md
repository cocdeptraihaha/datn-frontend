## Store Creation Pool - Completed (2026-11-16)

- `/auth/create-store` now sends `store_name` together with the requested domain.
- The backend claims a pre-provisioned tenant (sample product + six default pages); the admin header and storefront read the store name from `GET /api/tenant-info` (`name` / `store_name`).

## Puck Storefront Pages - Completed (2026-11-16)

- Added `@puckeditor/core@0.24.0` and `src/page-builder/` for the shared editor/renderer config.
- Added MVP blocks: Hero, Rich Text, Image, Product Grid, Category Grid, Benefits.
- Added admin page designer at `/admin/online-store/pages` and `/admin/online-store/pages/[slug]` with debounced autosave, `expected_version` conflict handling and explicit publish.
- Added public rendering for tenant home, `/about`, `/contact` and `/policies/{slug}` from published Puck data, with a fallback when a page is not published.
- Admin access now comes from `GET /api/admin/access-context`; staff receives `site_pages.manage` from the backend.
- Frontend verification: Vitest 21 tests passed, `npx tsc --noEmit` passed, production build passed, Playwright 4 tests passed (API mocked).
- Full repository ESLint still reports pre-existing errors in unrelated admin/storefront files; files changed for Puck pass scoped ESLint.
- Phase 5 smoke on tenant `lshop` (PostgreSQL): home/about/contact/shipping-policy returned 200 with server-rendered Puck content; admin access/draft/publish returned 200, stale draft returned 409. Warm dev TTFB ~0.79–1.05 s. Middleware now avoids the tenant-root trailing-slash redirect and server fetch preserves the tenant `Host` header.
- Real-backend E2E: `npm run test:e2e:real` with `E2E_REAL_TOKEN`; passed against tenant `lshop` (open designer, confirm saved draft, publish, reload public About).
- Core Web Vitals: `npm run test:e2e:perf` with `E2E_PERF=1`; measured TTFB ~0.92–1.05 s, FCP/LCP ~1.08–1.19 s, CLS ~0.010. INP is not captured reliably in headless Chromium.

## Task 36 - Completed
- Backend: Created `Review` Model and migration. Exposed Storefront API for posting reviews & getting average rating. Admin API for managing & approving reviews.
- Frontend: Created Star rating component and reviews section on product detail page (`frontend/src/app/products/[identifier]/page.tsx`). Created `/admin/reviews` page for Merchant to moderate reviews.
- Committed continuously using `cocdeptraihaha` (`firefrog2804@gmail.com`).

# DATN

## Task 22 - Completed
- Created `frontend/src/app/admin/apps/page.tsx` for Merchant app store.
- Created `frontend/src/app/superadmin/apps/page.tsx` for Superadmin app approval.
- Used Shadcn UI components, tailwind, and `--tenant-primary` color variable.
- Committed continuously using `cocdeptraihaha` (`firefrog2804@gmail.com`).

## Task 19 - Completed
- Created `frontend/src/app/admin/invoices/page.tsx` with invoices list and mock Export PDF button.
- Created `frontend/src/app/admin/notifications/page.tsx` for Zalo ZNS/SMS template config and notification log.
- Used Shadcn UI components, dark mode, and `--tenant-primary` color.
- Committed continuously using `cocdeptraihaha` (`firefrog2804@gmail.com`).
