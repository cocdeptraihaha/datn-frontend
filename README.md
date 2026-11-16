## Host Separation - Completed (2026-11-16)

- Root domain (`localhost`): marketing, tenant auth, create-store, and merchant `/admin`.
- Platform domain (`platform.localhost`): `/auth/login` for superadmins and `/superadmin`.
- Tenant subdomains (`lshop.localhost`): storefront and customer flows only; `/admin`, `/auth`, `/superadmin` redirect to the correct host.
- Admin API requests from the root host send `X-Tenant-Id` and no longer call the tenant host.
- `GET /api/admin/access-context` returns `stores`; the header shows a store switcher when the user has more than one, and `/admin/select-store` renders role cards (store name, domain, role) to switch the active tenant.
- `NEXT_PUBLIC_PLATFORM_DOMAIN` configures the platform host (default `platform.<root-domain>`).

## Store Creation Pool - Completed (2026-11-16)

- `/auth/create-store` now sends `store_name` together with the requested domain.
- The backend claims a pre-provisioned tenant (sample product + six default pages); the admin header reads the store name from `GET /api/admin/access-context`, while the storefront reads `GET /api/tenant-info`.

## Puck Storefront Pages - Completed (2026-11-16)

- Added `@puckeditor/core@0.24.0` and `src/page-builder/` for the shared editor/renderer config.
- Added MVP blocks: Hero, Rich Text, Image, Product Grid, Category Grid, Benefits.
- Added admin page designer at `/admin/online-store/pages` and `/admin/online-store/pages/[slug]` with debounced autosave, `expected_version` conflict handling and explicit publish.
- Added public rendering for tenant home, `/about`, `/contact` and `/policies/{slug}` from published Puck data, with a fallback when a page is not published.
- Admin access now comes from `GET /api/admin/access-context`; staff receives `site_pages.manage` from the backend.
- Frontend verification: Vitest 21 tests passed, `npx tsc --noEmit` passed, production build passed, Playwright 4 tests passed (API mocked).
- Full repository ESLint still reports pre-existing errors in unrelated admin/storefront files; files changed for Puck pass scoped ESLint.
- Phase 5 smoke on tenant `lshop` (PostgreSQL): home/about/contact/shipping-policy returned 200 with server-rendered Puck content; admin access/draft/publish returned 200, stale draft returned 409. Warm dev TTFB ~0.79–1.05 s. Middleware now avoids the tenant-root trailing-slash redirect and server fetch preserves the tenant `Host` header.
- Real-backend E2E: `npm run test:e2e:real` with `E2E_REAL_TOKEN`; merchant admin runs at the root host (`E2E_REAL_CENTRAL_URL`, default `http://localhost:3000`) and the public About page is checked at `E2E_REAL_STORE_URL` (default `http://lshop.localhost:3000`).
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
