"use client";

import { useCallback, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { isLayoutSlug } from "@/page-builder/layout-slugs";
import { createSitePage, type SitePageSummary } from "@/page-builder/services/site-pages";
import { SLUG_PATTERN, summarizeCreated } from "./online-store-pages-model";

type UseCreatePageFormOptions = {
  pageBySlug: Map<string, SitePageSummary>;
  addCreatedPage: (page: SitePageSummary) => void;
};

export function useCreatePageForm({ pageBySlug, addCreatedPage }: UseCreatePageFormOptions) {
  const [createOpen, setCreateOpen] = useState(false);
  const [customSlug, setCustomSlug] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [customType, setCustomType] = useState<"content" | "policy">("content");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);

  const toggleCreatePanel = useCallback(() => {
    setCreateOpen((open) => !open);
    setCreatedSlug(null);
  }, []);

  const closeCreatePanel = useCallback(() => setCreateOpen(false), []);

  const handleCreateCustomPage = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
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
        addCreatedPage(summary);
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
    [addCreatedPage, customSlug, customTitle, customType, pageBySlug],
  );

  return {
    createOpen,
    customSlug,
    setCustomSlug,
    customTitle,
    setCustomTitle,
    customType,
    setCustomType,
    createError,
    creatingCustom,
    createdSlug,
    toggleCreatePanel,
    closeCreatePanel,
    handleCreateCustomPage,
  };
}
