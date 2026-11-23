"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, Edit2, Loader2, FolderTree, Search, UploadCloud, X } from "lucide-react";
import api from "@/lib/api";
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

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    slug: string;
    parent_id: string;
  }>({
    name: "",
    slug: "",
    parent_id: "",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [existingMediaId, setExistingMediaId] = useState<number | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/admin/categories`, {
        params: { search: search || undefined },
      });
      const data = res.data.data || res.data;
      setCategories(Array.isArray(data) ? data : []);

      if (!search) {
        setAllCategories(Array.isArray(data) ? data : []);
      }
    } catch {
      toast.error("Không thể tải danh sách danh mục");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const load = async () => {
      await fetchCategories();
    };
    load();
  }, [fetchCategories]);

  const handleOpenModal = (category?: Category) => {
    if (category) {
      setEditingId(category.id);
      setFormData({
        name: category.name,
        slug: category.slug,
        parent_id: category.parent_id ? String(category.parent_id) : "",
      });
      setExistingMediaId(category.media_id ?? category.media?.id ?? null);
      setImagePreview(category.media?.url ?? null);
    } else {
      setEditingId(null);
      setFormData({ name: "", slug: "", parent_id: "" });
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      let mediaId = formData.parent_id ? null : (imageRemoved ? null : existingMediaId);

      if (imageFile && !formData.parent_id) {
        const mediaData = new FormData();
        mediaData.append("file", imageFile);
        mediaData.append("alt_text", formData.name || imageFile.name);
        const mediaRes = await api.post("/admin/media", mediaData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        mediaId = mediaRes.data?.media?.id ?? null;
      }

      const payload = {
        name: formData.name,
        slug: formData.slug || undefined,
        parent_id: formData.parent_id ? Number(formData.parent_id) : null,
        media_id: mediaId,
      };

      if (editingId) {
        await api.put(`/admin/categories/${editingId}`, payload);
        toast.success("Cập nhật danh mục thành công");
      } else {
        await api.post("/admin/categories", payload);
        toast.success("Tạo danh mục mới thành công");
      }

      setModalOpen(false);
      fetchCategories();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Có lỗi xảy ra");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa danh mục này?")) return;

    try {
      await api.delete(`/admin/categories/${id}`);
      toast.success("Xóa danh mục thành công");
      fetchCategories();
    } catch {
      toast.error("Không thể xóa danh mục");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Danh mục sản phẩm</h1>
          <p className="text-sm text-slate-500 mt-1">
            Quản lý cấu trúc phân cấp danh mục ngành hàng.
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Thêm danh mục
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm danh mục..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-slate-900"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
          </div>
        ) : categories.length === 0 ? (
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
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4 font-semibold text-slate-900 flex items-center gap-2">
                      <FolderTree className="h-4 w-4 text-indigo-500 shrink-0" />
                      {cat.name}
                    </td>
                    <td className="px-6 py-4 text-slate-500 font-mono text-xs">
                      {cat.slug}
                    </td>
                    <td className="px-6 py-4">
                      {cat.parent ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                          {cat.parent.name}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Danh mục gốc</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenModal(cat)}
                        className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-md transition-colors"
                        title="Chỉnh sửa"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(cat.id)}
                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="Xóa"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? "Cập nhật danh mục" : "Thêm danh mục mới"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Tên danh mục *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="Ví dụ: Áo Nam, Giày Thể Thao..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Đường dẫn (Slug)
                </label>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={(e) =>
                    setFormData({ ...formData, slug: e.target.value })
                  }
                  placeholder="Tự động tạo nếu để trống"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Danh mục cha (Tùy chọn)
                </label>
                <select
                  value={formData.parent_id}
                  onChange={(e) =>
                    setFormData({ ...formData, parent_id: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-slate-900"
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
              </div>

              {!formData.parent_id ? (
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
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingId ? "Lưu thay đổi" : "Tạo danh mục"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
