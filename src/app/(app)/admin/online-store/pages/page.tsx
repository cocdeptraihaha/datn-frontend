"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FileText, FolderTree, Loader2, Package, Palette, Pencil, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { sitePagesQueryOptions } from "@/lib/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import {
  COLLECTION_LAYOUT_SLUG,
  PRODUCT_LAYOUT_SLUG,
  isLayoutSlug,
  parseLayoutSlug,
  productCategoryLayoutSlug,
  productProductLayoutSlug,
} from "@/page-builder/layout-slugs";
import { createSitePage, saveSitePageDraft, type SitePageSummary } from "@/page-builder/services/site-pages";
import { createDefaultProductLayout } from "@/page-builder/extra/product-layouts";

const HOME_SLUG = "home";
const PRODUCT_DETAIL_TITLE = "Trang chi tiết sản phẩm";

const typeLabels: Record<string, string> = {
  home: "Trang chủ",
  content: "Nội dung",
  policy: "Chính sách",
  product: "Bố cục sản phẩm",
  collection: "Bố cục bộ sưu tập",
};

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const summarizeCreated = (
  input: { slug: string; title: string; page_type: string },
  result?: Partial<SitePageSummary> | null,
): SitePageSummary => ({
  slug: result?.slug ?? input.slug,
  title: result?.title ?? input.title,
  page_type: result?.page_type ?? input.page_type,
  draft_version: result?.draft_version ?? 1,
  published_version: result?.published_version ?? null,
  published_at: result?.published_at ?? null,
  updated_at: result?.updated_at ?? null,
  has_unpublished_changes: result?.has_unpublished_changes ?? true,
});

type PickOption = { id: number; name: string };

export default function OnlineStorePagesPage() {
  const router = useRouter();
  const { can, loading: accessLoading } = useAdminAccess();
  const hasAccess = can("site_pages.manage");

  const pagesQuery = useQuery({
    ...sitePagesQueryOptions,
    enabled: !accessLoading && hasAccess,
  });

  const rawPages = pagesQuery.data;
  const loading = pagesQuery.isLoading;
  const error = pagesQuery.isError ? "Không tải được danh sách trang." : null;

  const [createdPages, setCreatedPages] = useState<SitePageSummary[]>([]);
  const combinedPages = useMemo(() => {
    const pages = (rawPages ?? []) as SitePageSummary[];
    const existing = new Set(pages.map((page) => page.slug));
    return [...pages, ...createdPages.filter((page) => !existing.has(page.slug))];
  }, [createdPages, rawPages]);
  const pageBySlug = useMemo(
    () => new Map(combinedPages.map((page) => [page.slug, page])),
    [combinedPages],
  );
  const layoutPages = useMemo(
    () =>
      combinedPages.filter((page) => isLayoutSlug(page.slug)),
    [combinedPages],
  );

  const [creatingLayoutSlug, setCreatingLayoutSlug] = useState<string | null>(null);
  const [layoutPicker, setLayoutPicker] = useState<"category" | "product" | null>(null);
  const [layoutOptions, setLayoutOptions] = useState<PickOption[]>([]);
  const [layoutOptionsLoading, setLayoutOptionsLoading] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState("");
  const [initializingProductLayout, setInitializingProductLayout] = useState(false);
  const initializingProductLayoutRef = useRef(false);
  const [productLayoutError, setProductLayoutError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [customSlug, setCustomSlug] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [customType, setCustomType] = useState<"content" | "policy">("content");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);

  const createLayout = useCallback(
    async (slug: string, title: string, pageType: "product" | "collection") => {
      if (creatingLayoutSlug) {
        return;
      }
      setCreatingLayoutSlug(slug);
      try {
        const result = await createSitePage({ slug, title, page_type: pageType });
        const summary = summarizeCreated({ slug, title, page_type: pageType }, result);
        setCreatedPages((current) =>
          current.some((page) => page.slug === summary.slug) ? current : [...current, summary],
        );
        toast.success(`Đã tạo ${title}.`);
      } catch (err) {
        console.error("[site-pages] cannot create layout", err);
        const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
        toast.error(message || "Không tạo được bố cục. Thử lại sau.");
      } finally {
        setCreatingLayoutSlug(null);
      }
    },
    [creatingLayoutSlug],
  );

  const openProductLayoutEditor = useCallback(async () => {
    if (initializingProductLayoutRef.current) {
      return;
    }

    const href = `/admin/online-store/pages/${PRODUCT_LAYOUT_SLUG}`;
    if (pageBySlug.has(PRODUCT_LAYOUT_SLUG)) {
      router.push(href);
      return;
    }

    initializingProductLayoutRef.current = true;
    setInitializingProductLayout(true);
    setProductLayoutError(null);
    let createdSummary: SitePageSummary | null = null;

    try {
      const input = {
        slug: PRODUCT_LAYOUT_SLUG,
        title: PRODUCT_DETAIL_TITLE,
        page_type: "product" as const,
      };
      const created = await createSitePage(input);
      const summary = summarizeCreated(input, created);
      createdSummary = summary;
      setCreatedPages((current) =>
        current.some((page) => page.slug === summary.slug) ? current : [...current, summary],
      );
      const expectedVersion =
        typeof created?.draft_version === "number" ? created.draft_version : 1;
      const saved = await saveSitePageDraft(
        PRODUCT_LAYOUT_SLUG,
        createDefaultProductLayout(),
        expectedVersion,
      );
      if (saved) {
        const savedSummary = summarizeCreated(input, saved);
        setCreatedPages((current) => [
          savedSummary,
          ...current.filter((page) => page.slug !== PRODUCT_LAYOUT_SLUG),
        ]);
      }
      toast.success(`Đã tạo ${PRODUCT_DETAIL_TITLE}.`);
      router.push(href);
    } catch (err) {
      console.error("[site-pages] cannot initialize product layout", err);
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      const errorMessage = createdSummary
        ? "Trang chi tiết sản phẩm đã được tạo nhưng chưa lưu được bố cục mặc định. Mở trình chỉnh sửa để tiếp tục."
        : message || "Không khởi tạo được trang chi tiết sản phẩm. Thử lại sau.";
      setProductLayoutError(errorMessage);
      toast.error(errorMessage);
      void pagesQuery.refetch?.();
    } finally {
      initializingProductLayoutRef.current = false;
      setInitializingProductLayout(false);
    }
  }, [pageBySlug, pagesQuery, router]);

  const openLayoutPicker = useCallback(async (kind: "category" | "product") => {
    if (layoutPicker === kind) {
      setLayoutPicker(null);
      return;
    }
    setLayoutPicker(kind);
    setLayoutOptions([]);
    setSelectedOptionId("");
    setLayoutOptionsLoading(true);
    try {
      const response =
        kind === "category"
          ? await api.get("/admin/categories", { params: { per_page: 100 } })
          : await api.get("/admin/products", { params: { per_page: 100, is_active: 1 } });
      const rows = unwrapList<PickOption>(response.data).map((row) => ({
        id: row.id,
        name: row.name,
      }));
      setLayoutOptions(rows);
    } catch (err) {
      console.error("[site-pages] cannot load layout targets", err);
      toast.error(kind === "category" ? "Không tải được danh mục." : "Không tải được sản phẩm.");
    } finally {
      setLayoutOptionsLoading(false);
    }
  }, [layoutPicker]);

  const createPickedLayout = useCallback(async () => {
    if (!layoutPicker || !selectedOptionId) {
      return;
    }
    const option = layoutOptions.find((item) => String(item.id) === selectedOptionId);
    if (!option) {
      return;
    }
    const slug =
      layoutPicker === "category"
        ? productCategoryLayoutSlug(option.id)
        : productProductLayoutSlug(option.id);
    const title =
      layoutPicker === "category"
        ? `Bố cục danh mục ${option.name}`
        : `Bố cục sản phẩm ${option.name}`;
    await createLayout(slug, title, "product");
    setLayoutPicker(null);
    setSelectedOptionId("");
  }, [createLayout, layoutOptions, layoutPicker, selectedOptionId]);

  const handleCreateCustomPage = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setCreateError(null);
      const slug = customSlug.trim().toLowerCase();
      const title = customTitle.trim();

      if (!slug || !SLUG_PATTERN.test(slug)) {
        setCreateError("Đường dẫn chỉ gồm chữ thường, số và dấu gạch ngang (ví dụ: gioi-thieu).");
        return;
      }
      if (!title) {
        setCreateError("Vui lòng nhập tiêu đề trang.");
        return;
      }
      if (isLayoutSlug(slug)) {
        setCreateError("Đường dẫn này dành riêng cho bố cục sản phẩm hoặc bộ sưu tập.");
        return;
      }
      if (pageBySlug.has(slug)) {
        setCreateError("Đường dẫn này đã có trang khác sử dụng.");
        return;
      }

      setCreatingCustom(true);
      try {
        const result = await createSitePage({ slug, title, page_type: customType });
        const summary = summarizeCreated({ slug, title, page_type: customType }, result);
        setCreatedPages((current) =>
          current.some((page) => page.slug === summary.slug) ? current : [...current, summary],
        );
        setCreatedSlug(slug);
        setCustomSlug("");
        setCustomTitle("");
        setCreateError(null);
        toast.success("Đã tạo trang mới.");
      } catch (err) {
        console.error("[site-pages] cannot create page", err);
        const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
        setCreateError(message || "Không tạo được trang. Kiểm tra đường dẫn rồi thử lại.");
      } finally {
        setCreatingCustom(false);
      }
    },
    [customSlug, customTitle, customType, pageBySlug],
  );

  if (accessLoading || (hasAccess && loading)) {
    return (
      <div className="flex items-center justify-center py-24 text-[var(--app-muted-foreground)]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Đang tải danh sách trang...
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--app-input)] bg-[var(--app-card)] p-10 text-center text-sm text-[var(--app-muted-foreground)]">
        Bạn không có quyền thiết kế trang cửa hàng.
      </div>
    );
  }

  const homePage = pageBySlug.get(HOME_SLUG);
  const productShopLayout = pageBySlug.get(PRODUCT_LAYOUT_SLUG);
  const collectionLayout = pageBySlug.get(COLLECTION_LAYOUT_SLUG);
  const extraLayouts = layoutPages.filter(
    (page) => page.slug !== PRODUCT_LAYOUT_SLUG && page.slug !== COLLECTION_LAYOUT_SLUG,
  );
  const listedPages = combinedPages.filter(
    (page) => page.slug !== HOME_SLUG && page.slug !== PRODUCT_LAYOUT_SLUG,
  );
  const pickerLabel = layoutPicker === "category" ? "danh mục" : "sản phẩm";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--app-accent-foreground)]">
            <Palette className="h-4 w-4" />
            Thiết kế cửa hàng
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--app-card-foreground)]">Trang nội dung</h1>
          <p className="mt-2 text-sm text-[var(--app-muted-foreground)]">
            Chỉnh bố cục trang chủ, giới thiệu, liên hệ, chính sách, trang sản phẩm và bộ sưu tập. Thay đổi được
            lưu nháp; chỉ nội dung đã xuất bản mới hiển thị trên storefront.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateOpen((open) => !open);
            setCreatedSlug(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)]"
        >
          <Plus className="h-4 w-4" />
          Tạo trang mới
        </button>
      </header>

      {error ? (
        <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]">{error}</div>
      ) : null}

      {createOpen ? (
        <section aria-label="Tạo trang nội dung mới" className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5">
          <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">Trang nội dung mới</h2>
          <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
            Trang mới bắt đầu với bản nháp trống và có thể mở trong trình soạn thảo Puck.
          </p>
          <form onSubmit={handleCreateCustomPage} className="mt-4 grid gap-3 sm:grid-cols-3" noValidate>
            <label className="text-xs font-medium text-[var(--app-muted-foreground)]">
              Đường dẫn (slug)
              <input
                type="text"
                value={customSlug}
                onChange={(event) => setCustomSlug(event.target.value)}
                placeholder="vi-du-gioi-thieu"
                className="mt-1 w-full rounded-lg border border-[var(--app-input)] px-3 py-2 text-sm text-[var(--app-card-foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              />
            </label>
            <label className="text-xs font-medium text-[var(--app-muted-foreground)]">
              Tiêu đề
              <input
                type="text"
                value={customTitle}
                onChange={(event) => setCustomTitle(event.target.value)}
                placeholder="Giới thiệu cửa hàng"
                className="mt-1 w-full rounded-lg border border-[var(--app-input)] px-3 py-2 text-sm text-[var(--app-card-foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              />
            </label>
            <label className="text-xs font-medium text-[var(--app-muted-foreground)]">
              Loại trang
              <select
                value={customType}
                onChange={(event) => setCustomType(event.target.value as "content" | "policy")}
                className="mt-1 w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <option value="content">Nội dung</option>
                <option value="policy">Chính sách</option>
              </select>
            </label>
            <div className="flex items-center gap-2 sm:col-span-3">
              <button
                type="submit"
                disabled={creatingCustom}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              >
                {creatingCustom ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Tạo trang
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
              >
                Hủy
              </button>
            </div>
          </form>
          {createError ? (
            <p role="alert" className="mt-3 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs text-[var(--app-danger)]">
              {createError}
            </p>
          ) : null}
          {createdSlug ? (
            <p className="mt-3 flex items-center gap-2 rounded-lg border border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)] bg-[var(--app-accent)] px-3 py-2 text-xs text-[var(--app-accent-foreground)]">
              Đã tạo trang <span className="font-mono">/{createdSlug}</span>.
              <Link
                href={`/admin/online-store/pages/${createdSlug}`}
                className="font-semibold underline"
              >
                Mở trình chỉnh sửa
              </Link>
            </p>
          ) : null}
        </section>
      ) : null}

      <section aria-label="Trang mặc định" className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--app-accent-foreground)]" />
          <h2 className="text-lg font-semibold text-[var(--app-card-foreground)]">Trang mặc định</h2>
        </div>
        <p className="text-sm text-[var(--app-muted-foreground)]">
          Trang chủ và trang chi tiết sản phẩm luôn có sẵn để chỉnh sửa nhanh bố cục mặc định của cửa hàng.
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          <DefaultPageCard
            title="Trang chủ"
            description="Nội dung trang đầu tiên khách nhìn thấy khi vào cửa hàng."
            page={homePage}
            emptyLabel="Chưa có trang chủ"
            action={
              homePage ? (
                <Link
                  href={`/admin/online-store/pages/${homePage.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
                >
                  Chỉnh sửa
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : null
            }
          />
          <DefaultPageCard
            title={PRODUCT_DETAIL_TITLE}
            description="Bố cục mặc định cho trang chi tiết sản phẩm. Bố cục theo danh mục hoặc sản phẩm có thể thêm trong Nâng cao."
            page={productShopLayout}
            emptyLabel="Chưa tạo"
            action={
              initializingProductLayout ? (
                <button
                  type="button"
                  disabled
                  aria-busy="true"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] disabled:opacity-50"
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang khởi tạo...
                </button>
              ) : productShopLayout ? (
                <Link
                  href={`/admin/online-store/pages/${PRODUCT_LAYOUT_SLUG}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
                >
                  Chỉnh sửa
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void openProductLayoutEditor()}
                  disabled={initializingProductLayout}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                >
                  <Pencil className="h-4 w-4" />
                  Chỉnh sửa
                </button>
              )
            }
            error={productLayoutError}
          />
        </div>
      </section>

      <section aria-label="Bố cục bộ sưu tập" className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--app-accent-foreground)]" />
          <h2 className="text-lg font-semibold text-[var(--app-card-foreground)]">Bố cục bộ sưu tập</h2>
        </div>
        <p className="text-sm text-[var(--app-muted-foreground)]">
          Trang bộ sưu tập dùng cho mọi danh mục trừ khi có cấu hình riêng.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <LayoutCard
            title="Bố cục bộ sưu tập"
            description="Áp dụng cho trang danh sách sản phẩm theo danh mục."
            page={collectionLayout}
            creating={creatingLayoutSlug === COLLECTION_LAYOUT_SLUG}
            onCreate={() =>
              void createLayout(COLLECTION_LAYOUT_SLUG, "Bố cục bộ sưu tập", "collection")
            }
          />
        </div>
      </section>

      <section
        aria-label="Tùy chọn nâng cao"
        className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)]"
      >
        <button
          type="button"
          onClick={() => setAdvancedOpen((open) => !open)}
          aria-expanded={advancedOpen}
          className="flex w-full items-start justify-between gap-3 px-5 py-4 text-left"
        >
          <span>
            <span className="block text-base font-semibold text-[var(--app-card-foreground)]">Nâng cao</span>
            <span className="mt-1 block text-xs text-[var(--app-muted-foreground)]">
              Bố cục sản phẩm theo danh mục hoặc theo từng sản phẩm.
            </span>
          </span>
          <ArrowRight
            className={`mt-1 h-4 w-4 shrink-0 text-[var(--app-muted-foreground)] transition-transform ${
              advancedOpen ? "rotate-90" : ""
            }`}
          />
        </button>

        {advancedOpen ? (
          <div className="space-y-4 border-t border-[var(--app-border)] px-5 py-4">
            <p className="text-sm text-[var(--app-muted-foreground)]">
              Bố cục theo danh mục hoặc sản phẩm sẽ được ưu tiên hơn trang chi tiết sản phẩm mặc định.
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void openLayoutPicker("category")}
                aria-expanded={layoutPicker === "category"}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
              >
                <FolderTree className="h-4 w-4" />
                Tạo bố cục theo danh mục
              </button>
              <button
                type="button"
                onClick={() => void openLayoutPicker("product")}
                aria-expanded={layoutPicker === "product"}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
              >
                <Package className="h-4 w-4" />
                Tạo bố cục theo sản phẩm
              </button>
            </div>

            {layoutPicker ? (
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="text-xs font-medium text-[var(--app-muted-foreground)]">
                    Chọn {pickerLabel}
                    <select
                      aria-label={`Chọn ${pickerLabel}`}
                      value={selectedOptionId}
                      onChange={(event) => setSelectedOptionId(event.target.value)}
                      disabled={layoutOptionsLoading}
                      className="mt-1 block min-w-56 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]"
                    >
                      <option value="">-- Chọn --</option>
                      {layoutOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => void createPickedLayout()}
                    disabled={!selectedOptionId || creatingLayoutSlug !== null}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                  >
                    {creatingLayoutSlug ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    Tạo bố cục
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutPicker(null)}
                    className="rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
                  >
                    Hủy
                  </button>
                  {layoutOptionsLoading ? (
                    <span className="flex items-center gap-1.5 text-xs text-[var(--app-muted-foreground)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Đang tải...
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}

            {extraLayouts.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {extraLayouts.map((layoutPage) => {
                  const info = parseLayoutSlug(layoutPage.slug);
                  const label =
                    info?.kind === "product-category"
                      ? `Theo danh mục · #${info.categoryId}`
                      : info?.kind === "product-product"
                        ? `Theo sản phẩm · #${info.productId}`
                        : layoutPage.slug;
                  return (
                    <Link
                      key={layoutPage.slug}
                      href={`/admin/online-store/pages/${layoutPage.slug}`}
                      className="group rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 transition-colors hover:border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)] hover:shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-[var(--app-card-foreground)]">{layoutPage.title}</h3>
                        <ArrowRight className="h-4 w-4 text-[var(--app-muted-foreground)] group-hover:text-[var(--app-accent-foreground)]" />
                      </div>
                      <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">{label}</p>
                      <span className="mt-2 inline-flex rounded-full bg-[var(--app-muted)] px-2 py-0.5 text-[11px] text-[var(--app-muted-foreground)]">
                        {layoutPage.slug}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {listedPages.map((page) => (
          <Link
            key={page.slug}
            href={`/admin/online-store/pages/${page.slug}`}
            className="group rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5 transition-colors hover:border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)] hover:shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-[var(--app-accent)] p-2.5 text-[var(--app-accent-foreground)]">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold text-[var(--app-card-foreground)]">{page.title}</h2>
                  <p className="text-xs text-[var(--app-muted-foreground)]">
                    {page.slug} · {typeLabels[page.page_type] ?? page.page_type}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--app-muted-foreground)] transition-colors group-hover:text-[var(--app-accent-foreground)]" />
            </div>

            <div className="mt-4 flex items-center gap-2 text-xs">
              <PageStatus page={page} />
            </div>
          </Link>
        ))}
      </div>

      {combinedPages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--app-input)] bg-[var(--app-card)] p-10 text-center text-sm text-[var(--app-muted-foreground)]">
          Chưa có trang nào. Hãy tạo trang mới hoặc chạy seeder trang mặc định cho cửa hàng.
        </div>
      ) : null}
    </div>
  );
}

function PageStatus({ page }: { page: SitePageSummary }) {
  if (page.has_unpublished_changes) {
    return (
      <span
        title="Có thay đổi chưa xuất bản"
        aria-label="Có thay đổi chưa xuất bản"
        className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--app-warning-bg)] px-2 text-sm font-bold text-[var(--app-warning)]"
      >
        !
      </span>
    );
  }

  return (
    <>
      <span className="rounded-full bg-[var(--app-muted)] px-2 py-1 text-[var(--app-muted-foreground)]">Nháp</span>
      {page.published_version ? (
        <span className="rounded-full bg-[var(--app-accent)] px-2 py-1 text-[var(--app-accent-foreground)]">
          Đã xuất bản
        </span>
      ) : (
        <span className="rounded-full bg-[var(--app-warning-bg)] px-2 py-1 text-[var(--app-warning)]">
          Chưa xuất bản
        </span>
      )}
    </>
  );
}

function DefaultPageCard({
  title,
  description,
  page,
  emptyLabel,
  action,
  error,
}: {
  title: string;
  description: string;
  page?: SitePageSummary;
  emptyLabel: string;
  action: React.ReactNode;
  error?: string | null;
}) {
  return (
    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-[var(--app-card-foreground)]">{title}</h3>
          <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">{description}</p>
        </div>
        {page ? (
          <div className="flex shrink-0 items-center gap-2 text-xs">
            <PageStatus page={page} />
          </div>
        ) : (
          <span className="shrink-0 rounded-full bg-[var(--app-muted)] px-2 py-1 text-[11px] font-medium text-[var(--app-muted-foreground)]">
            {emptyLabel}
          </span>
        )}
      </div>
      {action ? <div className="mt-4">{action}</div> : null}
      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs text-[var(--app-danger)]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

function LayoutCard({
  title,
  description,
  page,
  creating,
  onCreate,
}: {
  title: string;
  description: string;
  page?: SitePageSummary;
  creating: boolean;
  onCreate: () => void;
}) {
  const href = page ? `/admin/online-store/pages/${page.slug}` : null;

  return (
    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-[var(--app-card-foreground)]">{title}</h3>
          <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">{description}</p>
        </div>
        {page ? (
          <span
            className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-medium ${
              page.has_unpublished_changes
                ? "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
                : page.published_version
                  ? "bg-[var(--app-accent)] text-[var(--app-accent-foreground)]"
                  : "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
            }`}
          >
            {page.has_unpublished_changes
              ? "Có thay đổi chưa lưu"
              : page.published_version
                ? "Đã xuất bản"
                : "Chưa xuất bản"}
          </span>
        ) : null}
      </div>
      <div className="mt-4">
        {href ? (
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
          >
            Mở trình chỉnh sửa
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={onCreate}
            disabled={creating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Tạo bố cục
          </button>
        )}
      </div>
    </div>
  );
}
