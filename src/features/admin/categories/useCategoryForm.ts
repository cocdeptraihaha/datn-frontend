"use client";

import { useMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  categoryFormSchema,
  mapMerchantApiErrors,
  pickFieldPaths,
  type CategoryFormValues,
} from "@/lib/merchant-form-schema";
import type { Category } from "./types";
import useCategoryMutations from "./useCategoryMutations";

export default function useCategoryForm(categories: Category[]) {
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    control,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: "", slug: "", parent_id: "" },
    mode: "onTouched",
  });
  const parentId = useWatch({ control, name: "parent_id" });

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [existingMediaId, setExistingMediaId] = useState<number | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);

  const entitlements = useMerchantEntitlements();
  const mediaGate = entitlements.gate("storage_mb", "media.upload");
  const { saveCategory, deleteCategory } = useCategoryMutations(categories);

  const handleOpenModal = (category?: Category) => {
    if (category) {
      setEditingId(category.id);
      reset({
        name: category.name,
        slug: category.slug,
        parent_id: category.parent_id ? String(category.parent_id) : "",
      });
      setExistingMediaId(category.media_id ?? category.media?.id ?? null);
      setImagePreview(category.media?.url ?? null);
    } else {
      setEditingId(null);
      reset({ name: "", slug: "", parent_id: "" });
      setExistingMediaId(null);
      setImagePreview(null);
    }
    setImageFile(null);
    setImageRemoved(false);
    setModalOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || mediaGate.blocked) return;

    if (imagePreview && imageFile) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setImageRemoved(false);
  };

  const handleRemoveImage = () => {
    if (imagePreview && imageFile) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    setExistingMediaId(null);
    setImageRemoved(true);
  };

  const onSubmit = async (values: CategoryFormValues) => {
    if (submitting) return;
    setSubmitting(true);
    setModalOpen(false);

    try {
      await saveCategory({
        editingId,
        values,
        imageFile,
        existingMediaId,
        imageRemoved,
      });
      toast.success(
        editingId
          ? "Cập nhật danh mục thành công"
          : "Tạo danh mục mới thành công",
      );
    } catch (err: unknown) {
      setModalOpen(true);
      const data = (
        err as {
          response?: {
            data?: {
              message?: string;
              errors?: Record<string, string[] | string>;
            };
          };
        }
      ).response?.data;
      const mapped = mapMerchantApiErrors(
        data?.errors,
        pickFieldPaths(["name", "slug", "parent_id"]),
      );
      for (const field of mapped.fields) {
        setError(field.path as keyof CategoryFormValues, {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof CategoryFormValues);
      }
      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Có lỗi xảy ra"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (category: Category) => {
    if (!confirm("Bạn có chắc chắn muốn xóa danh mục này?")) return;

    try {
      await deleteCategory(category);
      toast.success("Xóa danh mục thành công");
    } catch {
      toast.error("Không thể xóa danh mục");
    }
  };

  return {
    mediaGate,
    modalOpen,
    submitting,
    editingId,
    register,
    errors,
    parentId,
    imagePreview,
    handleOpenModal,
    handleImageChange,
    handleRemoveImage,
    onSubmit: handleSubmit(onSubmit),
    closeModal: () => setModalOpen(false),
    handleDelete,
  };
}
