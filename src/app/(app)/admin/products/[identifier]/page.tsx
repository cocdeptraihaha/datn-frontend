"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Loader2,
  Package,
  Layers,
  Sparkles,
  Save,
  Star,
  UploadCloud,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import Image from "next/image";

interface Category {
  id: number;
  name: string;
}

interface Attribute {
  id: number;
  name: string;
  code: string;
  values: Array<{ id: number; value: string; label?: string }>;
}

interface ApiProductImage {
  id: number;
  is_thumbnail?: boolean;
  media?: { url?: string };
}

const mapGallery = (product: {
  images?: ApiProductImage[];
  thumbnail?: { media?: { url?: string } };
}) => {
  const images = (product.images ?? [])
    .map((img) => ({
      id: img.id,
      url: img.media?.url ?? "",
      is_thumbnail: Boolean(img.is_thumbnail),
    }))
    .filter((img) => img.url !== "");

  return {
    images,
    thumbnailUrl:
      product.thumbnail?.media?.url ??
      images.find((img) => img.is_thumbnail)?.url ??
      images[0]?.url ??
      "",
  };
};

interface VariantInput {
  id?: number;
  sku: string;
  price: string | number;
  compare_at_price?: string | number | null;
  stock_quantity: string | number;
  attribute_value_ids: number[];
  options_label?: string;
  isDeleted?: boolean;
}

export default function AdminProductDetailPage() {
  const router = useRouter();
  const params = useParams();
  const identifier = params.identifier as string;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [attributes, setAttributes] = useState<Attribute[]>([]);

  // Base product fields
  const [formData, setFormData] = useState({
    id: 0,
    name: "",
    slug: "",
    category_id: "",
    brand: "",
    base_price: "",
    description: "",
    is_active: true,
  });

  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [productImages, setProductImages] = useState<
    Array<{ id: number; url: string; is_thumbnail: boolean }>
  >([]);
  const [imageBusy, setImageBusy] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Dynamic Specs (EAV Hybrid Key-Value)
  const [specs, setSpecs] = useState<Array<{ key: string; value: string }>>([]);

  // Variants management
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState<VariantInput[]>([]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [productRes, catsRes, attrsRes] = await Promise.all([
        api.get(`/admin/products/${identifier}`),
        api.get("/admin/categories"),
        api.get("/admin/attributes"),
      ]);

      const product = productRes.data.data || productRes.data;

      setCategories(catsRes.data.data || catsRes.data || []);
      setAttributes(attrsRes.data || []);

      // Populate Form Data
      setFormData({
        id: product.id,
        name: product.name || "",
        slug: product.slug || "",
        category_id: product.category?.id?.toString() || "",
        brand: product.brand || "",
        base_price: product.base_price?.toString() || "",
        description: product.description || "",
        is_active: product.is_active ?? true,
      });

      const gallery = mapGallery(product);
      setProductImages(gallery.images);
      setThumbnailUrl(gallery.thumbnailUrl);

      // Populate Specs
      if (product.specs && typeof product.specs === "object") {
        const specArr = Object.entries(product.specs).map(([key, value]) => ({
          key,
          value: String(value),
        }));
        setSpecs(specArr.length > 0 ? specArr : [
          { key: "material", value: "" },
          { key: "origin", value: "" }
        ]);
      } else {
        setSpecs([
          { key: "material", value: "" },
          { key: "origin", value: "" }
        ]);
      }

      // Populate Variants
      if (product.variants && product.variants.length > 0) {
        setHasVariants(product.variants.length > 1 || product.variants[0].sku !== `${(product.slug || product.name || "PRD").substring(0, 6).toUpperCase()}-DEF`);

        const variantsData = product.variants.map((v: Record<string, unknown>) => {
          // Extract attribute_value_ids from the variant data structure returned by API
          // This depends on how the API returns variant attributes
          const attrValueIds = v.attribute_values ? (v.attribute_values as Array<{id: number}>).map(av => av.id) : [];

          return {
            id: v.id as number,
            sku: v.sku as string,
            price: (v.price as number)?.toString() || "0",
            compare_at_price: (v.compare_at_price as number)?.toString() || "",
            stock_quantity: (v.stock_quantity as number)?.toString() || "0",
            attribute_value_ids: attrValueIds,
          };
        });
        setVariants(variantsData);
      }

    } catch {
      toast.error("Không thể tải thông tin sản phẩm");
    } finally {
      setLoading(false);
    }
  }, [identifier]);

  useEffect(() => {
    const load = async () => {
      if (identifier) {
        await fetchData();
      }
    };
    load();
  }, [identifier, fetchData]);

  const handleAddSpec = () => {
    setSpecs([...specs, { key: "", value: "" }]);
  };

  const handleRemoveSpec = (idx: number) => {
    setSpecs(specs.filter((_, i) => i !== idx));
  };

  const handleSpecChange = (idx: number, field: "key" | "value", val: string) => {
    const updated = [...specs];
    updated[idx][field] = val;
    setSpecs(updated);
  };

  const handleAddVariant = () => {
    setVariants([
      ...variants,
      {
        sku: `${formData.name ? formData.name.substring(0, 3).toUpperCase() : "SKU"}-${Date.now().toString().slice(-4)}`,
        price: formData.base_price || "0",
        stock_quantity: "10",
        attribute_value_ids: [],
      },
    ]);
  };

  const handleRemoveVariant = (idx: number) => {
    const updated = [...variants];
    if (updated[idx].id) {
      updated[idx].isDeleted = true;
    } else {
      updated.splice(idx, 1);
    }
    setVariants(updated);
  };

  const handleVariantChange = (
    idx: number,
    field: keyof VariantInput,
    val: string | number | number[]
  ) => {
    const updated = [...variants];
    (updated[idx] as unknown as Record<string, unknown>)[field] = val;
    setVariants(updated);
  };

  const refreshImages = async (productId: number) => {
    const res = await api.get(`/admin/products/${productId}`);
    const gallery = mapGallery(res.data.data || res.data);
    setProductImages(gallery.images);
    setThumbnailUrl(gallery.thumbnailUrl);
  };

  const handleUploadImages = async (files: FileList | null) => {
    if (!files?.length || !formData.id) return;

    setImageBusy(true);
    try {
      const startOrder = productImages.length;
      const hasThumbnail = productImages.some((image) => image.is_thumbnail);

      for (const [index, file] of Array.from(files).entries()) {
        const mediaData = new FormData();
        mediaData.append("file", file);
        mediaData.append("alt_text", formData.name || file.name);
        const mediaRes = await api.post("/admin/media", mediaData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const mediaId = mediaRes.data?.media?.id;

        if (!mediaId) throw new Error("Media upload failed");
        await api.post(`/admin/products/${formData.id}/images`, {
          media_id: mediaId,
          is_thumbnail: !hasThumbnail && index === 0,
          sort_order: startOrder + index,
        });
      }

      await refreshImages(formData.id);
      toast.success("Đã thêm ảnh sản phẩm");
    } catch {
      toast.error("Không tải được ảnh lên. Thử lại.");
    } finally {
      setImageBusy(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const setMainImage = async (imageId: number) => {
    setImageBusy(true);
    try {
      await api.patch(`/admin/products/${formData.id}/images/${imageId}`, { is_thumbnail: true });
      await refreshImages(formData.id);
    } catch {
      toast.error("Không đặt được ảnh chính");
    } finally {
      setImageBusy(false);
    }
  };

  const removeProductImage = async (imageId: number) => {
    if (!window.confirm("Xóa ảnh này khỏi sản phẩm?")) return;

    setImageBusy(true);
    try {
      await api.delete(`/admin/products/${formData.id}/images/${imageId}`);
      await refreshImages(formData.id);
    } catch {
      toast.error("Không xóa được ảnh");
    } finally {
      setImageBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Build specs JSON object
      const specsObject: Record<string, string> = {};
      specs.forEach((s) => {
        if (s.key.trim() && s.value.trim()) {
          specsObject[s.key.trim()] = s.value.trim();
        }
      });

      // Format variants payload (filtering out logically deleted unless we need to send them for deletion)
      let formattedVariants = undefined;
      if (hasVariants && variants.length > 0) {
        // Here we might just send the active variants, or include logic for deletion if API supports it
        formattedVariants = variants.filter(v => !v.isDeleted).map((v) => ({
          id: v.id,
          sku: v.sku,
          price: Number(v.price),
          compare_at_price: v.compare_at_price ? Number(v.compare_at_price) : null,
          stock_quantity: Number(v.stock_quantity) || 0,
          attribute_value_ids: v.attribute_value_ids,
        }));
      } else {
        formattedVariants = [
          {
            sku: `${(formData.slug || formData.name || "PRD").substring(0, 6).toUpperCase()}-DEF`,
            price: Number(formData.base_price) || 0,
            stock_quantity: 100,
            attribute_value_ids: [],
          },
        ];
      }

      const payload = {
        name: formData.name,
        slug: formData.slug || undefined,
        category_id: formData.category_id ? Number(formData.category_id) : null,
        brand: formData.brand || undefined,
        base_price: Number(formData.base_price) || 0,
        description: formData.description || undefined,
        specs: Object.keys(specsObject).length > 0 ? specsObject : undefined,
        is_active: formData.is_active,
        variants: formattedVariants,
      };

      await api.put(`/admin/products/${formData.id}`, payload);
      toast.success("Cập nhật sản phẩm thành công!");
      router.push("/admin/products");
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Không thể cập nhật sản phẩm");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link
          href="/admin/products"
          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors dark:hover:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Chi tiết sản phẩm</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Cập nhật thông tin, thông số kỹ thuật và các biến thể SKU.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Thông tin chung */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Package className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Thông tin chung
            </h2>
          </div>

          <div className="flex gap-4">
             {/* Thumbnail Section */}
             <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={imageBusy}
              className="w-32 h-32 shrink-0 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden flex flex-col items-center justify-center relative group"
             >
              {thumbnailUrl ? (
                <>
                  <Image src={thumbnailUrl} alt="Thumbnail" fill sizes="128px" className="object-cover" />
                  <div className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center">
                    <span className="text-white text-xs">Đổi ảnh</span>
                  </div>
                </>
              ) : (
                <div className="text-center text-slate-400 p-2">
                  <Package className="h-8 w-8 mx-auto mb-1 opacity-50" />
                  <span className="text-[10px] uppercase font-semibold">Thêm ảnh</span>
                </div>
              )}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Tên sản phẩm *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Danh mục
                </label>
                <select
                  value={formData.category_id}
                  onChange={(e) =>
                    setFormData({ ...formData, category_id: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="">Chọn danh mục...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Thương hiệu (Brand)
                </label>
                <input
                  type="text"
                  value={formData.brand}
                  onChange={(e) =>
                    setFormData({ ...formData, brand: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Giá niêm yết cơ bản (VND) *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={formData.base_price}
                  onChange={(e) =>
                    setFormData({ ...formData, base_price: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Đường dẫn (Slug)
                </label>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={(e) =>
                    setFormData({ ...formData, slug: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Mô tả chi tiết
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({...formData, is_active: e.target.checked})}
                    className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:bg-slate-800"
                  />
                  Sản phẩm đang kích hoạt (Hiển thị trên store)
                </label>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-400">
                Ảnh sản phẩm ({productImages.length})
              </span>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={imageBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                {imageBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
                Thêm ảnh
              </button>
            </div>

            {productImages.length === 0 ? (
              <p className="text-xs text-slate-400">Chưa có ảnh. Bấm “Thêm ảnh” để tải lên R2.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {productImages.map((image) => (
                  <div
                    key={image.id}
                    className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <Image src={image.url} alt="Ảnh sản phẩm" fill sizes="96px" className="object-cover" />
                    {image.is_thumbnail ? (
                      <span className="absolute top-1 left-1 rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        Ảnh chính
                      </span>
                    ) : null}
                    <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-black/50 p-1 opacity-0 transition-opacity group-hover:opacity-100">
                      {!image.is_thumbnail ? (
                        <button
                          type="button"
                          onClick={() => setMainImage(image.id)}
                          disabled={imageBusy}
                          className="rounded bg-white/90 p-1 text-slate-700 hover:text-indigo-600"
                          title="Đặt làm ảnh chính"
                        >
                          <Star className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => removeProductImage(image.id)}
                        disabled={imageBusy}
                        className="rounded bg-white/90 p-1 text-slate-700 hover:text-rose-600"
                        title="Xóa ảnh"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => handleUploadImages(e.target.files)}
              className="hidden"
            />
          </div>
        </div>

        {/* 2. Thông số kỹ thuật động (Specs JSON) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Thông số động
              </h2>
            </div>
            <button
              type="button"
              onClick={handleAddSpec}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
            >
              <Plus className="h-3.5 w-3.5" /> Thêm thông số
            </button>
          </div>

          <div className="space-y-3">
            {specs.map((spec, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder="Mã thuộc tính"
                  value={spec.key}
                  onChange={(e) => handleSpecChange(idx, "key", e.target.value)}
                  className="w-1/3 px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Giá trị"
                  value={spec.value}
                  onChange={(e) => handleSpecChange(idx, "value", e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveSpec(idx)}
                  className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Quản lý biến thể SKU */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Biến thể sản phẩm
              </h2>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={hasVariants}
                onChange={(e) => setHasVariants(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:bg-slate-800"
              />
              Sản phẩm có nhiều phiên bản
            </label>
          </div>

          {hasVariants ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Tạo danh sách các SKU cụ thể:
                </span>
                <button
                  type="button"
                  onClick={handleAddVariant}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-md hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm biến thể SKU
                </button>
              </div>

              {variants.filter(v => !v.isDeleted).map((variant, displayIdx) => {
                // Find actual index in state array to correctly update
                const vIdx = variants.indexOf(variant);

                return (
                <div
                  key={variant.id || `temp-${vIdx}`}
                  className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                      Biến thể #{displayIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveVariant(vIdx)}
                      className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Mã SKU *
                      </label>
                      <input
                        type="text"
                        required
                        value={variant.sku}
                        onChange={(e) =>
                          handleVariantChange(vIdx, "sku", e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Giá bán (VND) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={variant.price}
                        onChange={(e) =>
                          handleVariantChange(vIdx, "price", e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Tồn kho
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={variant.stock_quantity}
                        onChange={(e) =>
                          handleVariantChange(
                            vIdx,
                            "stock_quantity",
                            e.target.value
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Attributes selection for this variant */}
                  {attributes.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Thuộc tính:
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {attributes.map((attr) => {
                          // Find selected value for this attribute if any
                          const selectedVal = variant.attribute_value_ids.find(id => attr.values.some(v => v.id === id));

                          return (
                          <div key={attr.id} className="flex items-center gap-1">
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                              {attr.name}:
                            </span>
                            <select
                              value={selectedVal || ""}
                              className="text-xs border border-slate-300 dark:border-slate-600 rounded px-2 py-1 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                              onChange={(e) => {
                                const valId = Number(e.target.value);
                                const current = variant.attribute_value_ids.filter(
                                  (id) => !attr.values.some((v) => v.id === id)
                                );

                                handleVariantChange(vIdx, "attribute_value_ids",
                                  valId ? [...current, valId] : current
                                );
                              }}
                            >
                              <option value="">-- Chọn --</option>
                              {attr.values.map((val) => (
                                <option key={val.id} value={val.id}>
                                  {val.value}
                                </option>
                              ))}
                            </select>
                          </div>
                        )})}
                      </div>
                    </div>
                  )}
                </div>
              )})}
            </div>
          ) : (
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Sản phẩm đơn giản sẽ tự động tạo/cập nhật một biến thể chuẩn theo giá cơ bản.
            </p>
          )}
        </div>

        {/* Submit action */}
        <div className="flex justify-end gap-3">
          <Link
            href="/admin/products"
            className="px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            Hủy bỏ
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 shadow-sm"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Lưu thay đổi
          </button>
        </div>
      </form>
    </div>
  );
}
