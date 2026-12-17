"use client";

import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Plus, Trash2, Edit2, Loader2, FolderTree, Search, UploadCloud, X, ChevronRight, ChevronDown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  categoryFormSchema,
  mapMerchantApiErrors,
  pickFieldPaths,
  type CategoryFormValues,
} from "@/lib/merchant-form-schema";
import api from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { adminPageInfo, adminRows, queryKeys, type ListParams } from "@/lib/queries";
import { insertAdminRow, temporaryAdminId, updateAdminRow, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { buildCategoryRows } from "./category-tree";
import { toast } from "sonner";

interface Category {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  parent?: Category;
  children?: Category[];
  media_id?: number | null;
  media?: { id: number; url: string } | null;
}

const matchesCategory = (category: Category, { search }: ListParams) =>
  typeof search !== "string" || category.name.toLowerCase().includes(search.toLowerCase());

export default function AdminCategoriesPage() {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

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

  const mutateCategory = useAdminListMutation<Category>("categories", true);

  const categoriesQuery = useQuery({
    queryKey: queryKeys.adminCategories({ categoryTree: true }),
    queryFn: async ({ signal }) => {
      const rows: Category[] = [];
      let page = 1;
      let lastPage = 1;
      do {
        signal.throwIfAborted();
        const { data } = await api.get("/admin/categories", { params: { page, per_page: 100 } });
        signal.throwIfAborted();
        rows.push(...adminRows<Category>(data));
        lastPage = adminPageInfo(data)?.lastPage ?? 1;
        page += 1;
      } while (page <= lastPage);
      return rows;
    },
  });

  const { rows: categories, isPending } = useOptimisticAdminRows<Category>("categories", categoriesQuery.data);
  const allCategories = categories;
  const categoryById = useMemo(() => new Map(allCategories.map((c) => [c.id, c] as const)), [allCategories]);
  const visibleRows = useMemo(() => buildCategoryRows(categories, expandedIds, search), [categories, expandedIds, search]);
  const loading = categoriesQuery.isLoading;

  useEffect(() => {
    if (categoriesQuery.isError) toast.error("Không thể tải danh sách danh mục");
  }, [categoriesQuery.isError]);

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
    if (!file) return;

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
    const id = editingId ?? temporaryAdminId();
    const parentId = values.parent_id ? Number(values.parent_id) : null;
    const parent = allCategories.find((category) => category.id === parentId);
    const draft: Category = {
      id,
      name: values.name,
      slug: values.slug,
      parent_id: parentId,
      parent,
    };
    const apply = (row: Category) =>
      editingId
        ? updateAdminRow(id, (previous: Category) => ({ ...previous, ...row }), matchesCategory)
        : insertAdminRow(row, matchesCategory);
    setSubmitting(true);
    setModalOpen(false);

    try {
      await mutateCategory(id, apply(draft), async () => {
        let mediaId = parentId || imageRemoved ? null : existingMediaId;

        if (imageFile && !parentId) {
          const upload = await compressImageForUpload(imageFile);
          const mediaData = new FormData();
          mediaData.append("file", upload);
          mediaData.append("alt_text", values.name || imageFile.name);
          const mediaRes = await api.post("/admin/media", mediaData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id ?? null;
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
      }, (response) => {
        const saved = unwrapEntity<Category>(response.data);
        return saved ? apply(saved) : undefined;
      });
      toast.success(editingId ? "Cập nhật danh mục thành công" : "Tạo danh mục mới thành công");
    } catch (err: unknown) {
      setModalOpen(true);
      const data = (err as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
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
    const parent = allCategories.find((row) => row.id === category.parent_id) ?? category.parent;
    const removeCategory = (rows: Category[]) =>
      rows.filter((row) => row.id !== category.id).map((row) =>
        row.parent_id === category.id ? { ...row, parent_id: category.parent_id, parent } : row,
      );

    try {
      await mutateCategory(category.id, removeCategory, () => api.delete(`/admin/categories/${category.id}`));
      toast.success("Xóa danh mục thành công");
    } catch {
      toast.error("Không thể xóa danh mục");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Danh mục sản phẩm</h1>
          <p className="text-sm text-slate-500 mt-1">
            Quản lý cấu trúc phân cấp danh mục ngành hàng.
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          disabled={submitting}
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Thêm danh mục
        </button>
      </div>

      <div className="admin-card overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm danh mục..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-slate-900"
            />
          </div>
        </div>

        {loading && visibleRows.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 text-emerald-600 animate-spin" />
          </div>
        ) : visibleRows.length === 0 && categories.length > 0 ? (
          <div className="text-center py-16 px-4">
            <FolderTree className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600 font-medium">Không tìm thấy danh mục phù hợp</p>
            <p className="text-xs text-slate-400 mt-1">Thử từ khóa khác hoặc xóa ô tìm kiếm.</p>
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="text-center py-16 px-4">
            <FolderTree className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600 font-medium">Chưa có danh mục nào</p>
            <p className="text-xs text-slate-400 mt-1">
              Bắt đầu tạo danh mục đầu tiên cho cửa hàng của bạn.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Tên danh mục</th>
                  <th className="px-6 py-3">Đường dẫn (Slug)</th>
                  <th className="px-6 py-3">Danh mục cha</th>
                  <th className="px-6 py-3 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleRows.map(({ category: cat, depth, hasChildren, expanded }) => {
                  const parent = cat.parent ?? (cat.parent_id != null ? categoryById.get(cat.parent_id) : undefined);
                  return (
                  <tr key={cat.id} aria-busy={isPending(cat.id)} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      <div className="flex items-center gap-2" style={{ paddingInlineStart: `${Math.min(depth, 6) * 1.25}rem` }}>
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={() => setExpandedIds((prev) => { const next = new Set(prev); if (next.has(cat.id)) next.delete(cat.id); else next.add(cat.id); return next; })}
                            disabled={search.trim().length > 0}
                            aria-expanded={expanded}
                            aria-label={`${expanded ? "Thu gọn" : "Mở"} danh mục ${cat.name}`}
                            className="relative inline-flex size-8 items-center justify-center rounded text-slate-500 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50 before:absolute before:-inset-1.5"
                          >
                            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </button>
                        ) : (
                          <span className="w-8 shrink-0" aria-hidden="true" />
                        )}
                        <FolderTree className="h-4 w-4 text-emerald-500 shrink-0" />
                        {cat.name}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-500 font-mono text-xs">
                      {cat.slug}
                    </td>
                    <td className="px-6 py-4">
                      {parent ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                          {parent.name}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Danh mục gốc</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenModal(cat)}
                        disabled={submitting || isPending(cat.id)}
                        className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-slate-100 rounded-md transition-colors"
                        title="Chỉnh sửa"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(cat)}
                        disabled={submitting || isPending(cat.id)}
                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="Xóa"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <ModalOverlay onClose={() => setModalOpen(false)} className="bg-slate-900/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? "Cập nhật danh mục" : "Thêm danh mục mới"}
            </h2>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <div>
                <label htmlFor="category-name" className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Tên danh mục *
                </label>
                <input
                  id="category-name"
                  type="text"
                  required
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? "category-name-error" : undefined}
                  {...register("name")}
                  placeholder="Ví dụ: Áo Nam, Giày Thể Thao..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-slate-900"
                />
                <FormFieldError id="category-name-error" message={errors.name?.message} />
              </div>

              <div>
                <label htmlFor="category-slug" className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Đường dẫn (Slug)
                </label>
                <input
                  id="category-slug"
                  type="text"
                  aria-invalid={errors.slug ? true : undefined}
                  aria-describedby={errors.slug ? "category-slug-error" : undefined}
                  {...register("slug")}
                  placeholder="Tự động tạo nếu để trống"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-slate-900"
                />
                <FormFieldError id="category-slug-error" message={errors.slug?.message} />
              </div>

              <div>
                <label htmlFor="category-parent" className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Danh mục cha (Tùy chọn)
                </label>
                <select
                  id="category-parent"
                  aria-invalid={errors.parent_id ? true : undefined}
                  aria-describedby={errors.parent_id ? "category-parent-error" : undefined}
                  {...register("parent_id")}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-slate-900"
                >
                  <option value="">Không có (Danh mục gốc)</option>
                  {allCategories
                    .filter((c) => c.id !== editingId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
                <FormFieldError id="category-parent-error" message={errors.parent_id?.message} />
              </div>

              {!parentId ? (
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                    Ảnh danh mục
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                      {imagePreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imagePreview} alt="Ảnh danh mục" className="h-full w-full object-cover" />
                      ) : (
                        <FolderTree className="h-7 w-7 text-slate-300" />
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                        <UploadCloud className="h-3.5 w-3.5" />
                        Chọn ảnh
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleImageChange}
                          className="hidden"
                        />
                      </label>
                      {imagePreview ? (
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                          Bỏ ảnh
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingId ? "Lưu thay đổi" : "Tạo danh mục"}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}
