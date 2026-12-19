"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import {
  PRODUCT_LAYOUT_SLUG,
  productCategoryLayoutSlug,
  productProductLayoutSlug,
} from "@/page-builder/layout-slugs";
import { createSitePage, saveSitePageDraft, type SitePageSummary } from "@/page-builder/services/site-pages";
import { createDefaultProductLayout } from "@/page-builder/extra/product-layouts";
import { PRODUCT_DETAIL_TITLE, summarizeCreated, type PickOption } from "./online-store-pages-model";

type UseLayoutCreationOptions = {
  pageBySlug: Map<string, SitePageSummary>;
  refetch?: () => unknown;
  addCreatedPage: (page: SitePageSummary) => void;
  upsertCreatedPage: (page: SitePageSummary) => void;
};

export function useLayoutCreation({
  pageBySlug,
  refetch,
  addCreatedPage,
  upsertCreatedPage,
}: UseLayoutCreationOptions) {
  const router = useRouter();
  const [creatingLayoutSlug, setCreatingLayoutSlug] = useState<string | null>(null);
  const [layoutPicker, setLayoutPicker] = useState<"category" | "product" | null>(null);
  const [layoutOptions, setLayoutOptions] = useState<PickOption[]>([]);
  const [layoutOptionsLoading, setLayoutOptionsLoading] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState("");
  const [initializingProductLayout, setInitializingProductLayout] = useState(false);
  const initializingProductLayoutRef = useRef(false);
  const [productLayoutError, setProductLayoutError] = useState<string | null>(null);

  const createLayout = useCallback(
    async (slug: string, title: string, pageType: "product" | "collection") => {
      if (creatingLayoutSlug) {
        return;
      }
      setCreatingLayoutSlug(slug);
      try {
        const result = await createSitePage({ slug, title, page_type: pageType });
        const summary = summarizeCreated({ slug, title, page_type: pageType }, result);
        addCreatedPage(summary);
        toast.success(`Đã tạo ${title}.`);
      } catch (err) {
        console.error("[site-pages] cannot create layout", err);
        const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
        toast.error(message || "Không tạo được bố cục. Thử lại sau.");
      } finally {
        setCreatingLayoutSlug(null);
      }
    },
    [addCreatedPage, creatingLayoutSlug],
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
      addCreatedPage(summary);
      const expectedVersion =
        typeof created?.draft_version === "number" ? created.draft_version : 1;
      const saved = await saveSitePageDraft(
        PRODUCT_LAYOUT_SLUG,
        createDefaultProductLayout(),
        expectedVersion,
      );
      if (saved) {
        const savedSummary = summarizeCreated(input, saved);
        upsertCreatedPage(savedSummary);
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
      void refetch?.();
    } finally {
      initializingProductLayoutRef.current = false;
      setInitializingProductLayout(false);
    }
  }, [addCreatedPage, pageBySlug, refetch, router, upsertCreatedPage]);

  const openLayoutPicker = useCallback(
    async (kind: "category" | "product") => {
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
    },
    [layoutPicker],
  );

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

  return {
    creatingLayoutSlug,
    layoutPicker,
    layoutOptions,
    layoutOptionsLoading,
    selectedOptionId,
    initializingProductLayout,
    productLayoutError,
    createLayout,
    openProductLayoutEditor,
    openLayoutPicker,
    createPickedLayout,
    setLayoutPicker,
    setSelectedOptionId,
  };
}
