"use client";

import api from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { useMerchantEntitlements, useRefreshMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import { storageUploadReason } from "@/features/admin/subscription/merchant-entitlements";
import {
  insertAdminRow,
  temporaryAdminId,
  updateAdminRow,
  useAdminListMutation,
} from "@/lib/admin-list-mutations";
import type { CategoryFormValues } from "@/lib/merchant-form-schema";
import { matchesCategory, type Category } from "./types";

type SaveCategoryInput = {
  editingId: number | null;
  values: CategoryFormValues;
  imageFile: File | null;
  existingMediaId: number | null;
  imageRemoved: boolean;
};

export default function useCategoryMutations(categories: Category[]) {
  const mutateCategory = useAdminListMutation<Category>("categories", true);
  const entitlements = useMerchantEntitlements();
  const refreshQuota = useRefreshMerchantEntitlements();
  const mediaGate = entitlements.gate("storage_mb", "media.upload");

  const saveCategory = async ({
    editingId,
    values,
    imageFile,
    existingMediaId,
    imageRemoved,
  }: SaveCategoryInput) => {
    const id = editingId ?? temporaryAdminId();
    const parentId = values.parent_id ? Number(values.parent_id) : null;
    const parent = categories.find((category) => category.id === parentId);
    const draft: Category = {
      id,
      name: values.name,
      slug: values.slug,
      parent_id: parentId,
      parent,
    };
    const apply = (row: Category) =>
      editingId
        ? updateAdminRow(
            id,
            (previous: Category) => ({ ...previous, ...row }),
            matchesCategory,
          )
        : insertAdminRow(row, matchesCategory);

    return mutateCategory(
      id,
      apply(draft),
      async () => {
        let mediaId = parentId || imageRemoved ? null : existingMediaId;

        if (imageFile && !parentId) {
          if (mediaGate.blocked) throw new Error(mediaGate.reason ?? "Không thể tải ảnh.");
          const upload = await compressImageForUpload(imageFile);
          const reason = storageUploadReason(entitlements, upload.size);
          if (reason) throw new Error(reason);
          const mediaData = new FormData();
          mediaData.append("file", upload);
          mediaData.append("alt_text", values.name || imageFile.name);
          const mediaRes = await api.post("/admin/media", mediaData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id ?? null;
          void refreshQuota();
        }

        const payload = {
          name: values.name,
          slug: values.slug || undefined,
          parent_id: parentId,
          media_id: mediaId,
        };

        return editingId
          ? api.put(`/admin/categories/${editingId}`, payload)
          : api.post("/admin/categories", payload);
      },
      (response) => {
        const saved = unwrapEntity<Category>(response.data);
        return saved ? apply(saved) : undefined;
      },
    );
  };

  const deleteCategory = async (category: Category) => {
    const parent =
      categories.find((row) => row.id === category.parent_id) ??
      category.parent;
    const removeCategory = (rows: Category[]) =>
      rows
        .filter((row) => row.id !== category.id)
        .map((row) =>
          row.parent_id === category.id
            ? {
                ...row,
                parent_id: category.parent_id,
                parent,
              }
            : row,
        );

    await mutateCategory(
      category.id,
      removeCategory,
      () => api.delete(`/admin/categories/${category.id}`),
    );
  };

  return { saveCategory, deleteCategory };
}
