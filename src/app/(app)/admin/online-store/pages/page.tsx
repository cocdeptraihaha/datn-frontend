"use client";

import Link from "next/link";
import { ArrowRight, FileText, Loader2, Palette, Pencil, Plus } from "lucide-react";
import { COLLECTION_LAYOUT_SLUG, PRODUCT_LAYOUT_SLUG } from "@/page-builder/layout-slugs";
import AdvancedLayoutsSection from "./AdvancedLayoutsSection";
import CreatePagePanel from "./CreatePagePanel";
import DefaultPageCard from "./DefaultPageCard";
import EditPageLink from "./EditPageLink";
import LayoutCard from "./LayoutCard";
import PageSection from "./PageSection";
import PageStatus from "./PageStatus";
import { useCreatePageForm } from "./useCreatePageForm";
import { useLayoutCreation } from "./useLayoutCreation";
import { useSitePageCatalog } from "./useSitePageCatalog";
import { HOME_SLUG, PRODUCT_DETAIL_TITLE, typeLabels } from "./online-store-pages-model";

export default function OnlineStorePagesPage() {
  const catalog = useSitePageCatalog();
  const layoutCreation = useLayoutCreation({
    pageBySlug: catalog.pageBySlug,
    refetch: catalog.refetch,
    addCreatedPage: catalog.addCreatedPage,
    upsertCreatedPage: catalog.upsertCreatedPage,
  });
  const createForm = useCreatePageForm({
    pageBySlug: catalog.pageBySlug,
    addCreatedPage: catalog.addCreatedPage,
  });

  if (catalog.accessLoading || (catalog.hasAccess && catalog.loading)) {
    return (
      <div className="flex items-center justify-center py-24 text-[var(--app-muted-foreground)]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Đang tải danh sách trang...
      </div>
    );
  }

  if (!catalog.hasAccess) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--app-input)] bg-[var(--app-card)] p-10 text-center text-sm text-[var(--app-muted-foreground)]">
        Bạn không có quyền thiết kế trang cửa hàng.
      </div>
    );
  }

  const homePage = catalog.pageBySlug.get(HOME_SLUG);
  const productShopLayout = catalog.pageBySlug.get(PRODUCT_LAYOUT_SLUG);
  const collectionLayout = catalog.pageBySlug.get(COLLECTION_LAYOUT_SLUG);
  const listedPages = catalog.combinedPages.filter(
    (page) => page.slug !== HOME_SLUG && page.slug !== PRODUCT_LAYOUT_SLUG,
  );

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
          onClick={createForm.toggleCreatePanel}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)]"
        >
          <Plus className="h-4 w-4" />
          Tạo trang mới
        </button>
      </header>

      {catalog.error ? (
        <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]">{catalog.error}</div>
      ) : null}

      {createForm.createOpen ? (
        <CreatePagePanel
          customSlug={createForm.customSlug}
          customTitle={createForm.customTitle}
          customType={createForm.customType}
          createError={createForm.createError}
          creatingCustom={createForm.creatingCustom}
          createdSlug={createForm.createdSlug}
          onSlugChange={createForm.setCustomSlug}
          onTitleChange={createForm.setCustomTitle}
          onTypeChange={createForm.setCustomType}
          onSubmit={(event) => void createForm.handleCreateCustomPage(event)}
          onClose={createForm.closeCreatePanel}
        />
      ) : null}

      <PageSection
        title="Trang mặc định"
        description="Trang chủ và trang chi tiết sản phẩm luôn có sẵn để chỉnh sửa nhanh bố cục mặc định của cửa hàng."
      >
        <DefaultPageCard
          title="Trang chủ"
          description="Nội dung trang đầu tiên khách nhìn thấy khi vào cửa hàng."
          page={homePage}
          emptyLabel="Chưa có trang chủ"
          action={
            homePage ? (
              <EditPageLink href={`/admin/online-store/pages/${homePage.slug}`} />
            ) : null
          }
        />
        <DefaultPageCard
          title={PRODUCT_DETAIL_TITLE}
          description="Bố cục mặc định cho trang chi tiết sản phẩm. Bố cục theo danh mục hoặc sản phẩm có thể thêm trong Nâng cao."
          page={productShopLayout}
          emptyLabel="Chưa tạo"
          action={
            layoutCreation.initializingProductLayout ? (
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
              <EditPageLink href={`/admin/online-store/pages/${PRODUCT_LAYOUT_SLUG}`} />
            ) : (
              <button
                type="button"
                onClick={() => void layoutCreation.openProductLayoutEditor()}
                disabled={layoutCreation.initializingProductLayout}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              >
                <Pencil className="h-4 w-4" />
                Chỉnh sửa
              </button>
            )
          }
          error={layoutCreation.productLayoutError}
        />
      </PageSection>

      <PageSection
        title="Bố cục bộ sưu tập"
        description="Trang bộ sưu tập dùng cho mọi danh mục trừ khi có cấu hình riêng."
      >
        <LayoutCard
          title="Bố cục bộ sưu tập"
          description="Áp dụng cho trang danh sách sản phẩm theo danh mục."
          page={collectionLayout}
          creating={layoutCreation.creatingLayoutSlug === COLLECTION_LAYOUT_SLUG}
          onCreate={() =>
            void layoutCreation.createLayout(COLLECTION_LAYOUT_SLUG, "Bố cục bộ sưu tập", "collection")
          }
        />
      </PageSection>

      <AdvancedLayoutsSection
        layoutPages={catalog.layoutPages}
        layoutPicker={layoutCreation.layoutPicker}
        layoutOptions={layoutCreation.layoutOptions}
        layoutOptionsLoading={layoutCreation.layoutOptionsLoading}
        selectedOptionId={layoutCreation.selectedOptionId}
        creatingLayoutSlug={layoutCreation.creatingLayoutSlug}
        onOpenLayoutPicker={(kind) => void layoutCreation.openLayoutPicker(kind)}
        onSelectOption={layoutCreation.setSelectedOptionId}
        onCreatePickedLayout={() => void layoutCreation.createPickedLayout()}
        onClosePicker={() => layoutCreation.setLayoutPicker(null)}
      />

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

      {catalog.combinedPages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--app-input)] bg-[var(--app-card)] p-10 text-center text-sm text-[var(--app-muted-foreground)]">
          Chưa có trang nào. Hãy tạo trang mới hoặc chạy seeder trang mặc định cho cửa hàng.
        </div>
      ) : null}
    </div>
  );
}
