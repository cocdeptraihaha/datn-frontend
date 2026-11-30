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
import { matchesAdminProduct, type AdminProductRow } from "@/lib/admin-products";
import { updateAdminRow, useAdminListMutation } from "@/lib/admin-list-mutations";
import { unwrapData, unwrapEntity, unwrapList } from "@/lib/apiEnvelope";
import { adminRows, useAdminListQuery } from "@/lib/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import ProductSpecTemplateControls from "@/components/admin/ProductSpecTemplateControls";
import { toast } from "sonner";
import Image from "next/image";
import VariantImageField, {
  persistVariantImages,
  type VariantImageDraft,
} from "@/components/admin/VariantImageField";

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
  variant_id?: number | null;
  is_thumbnail?: boolean;
  media?: { url?: string };
}

interface AdminProduct {
  id: number;
  name: string;
  slug: string;
  category_id?: number | null;
  category?: { id: number; name: string } | null;
  brand?: string | null;
  base_price?: string | number | null;
  description?: string | null;
  is_active?: boolean;
  specs?: Record<string, unknown> | null;
  variants?: Array<{
    id: number;
    sku: string;
    price: string | number;
    stock_quantity?: number;
    attribute_values?: Array<{ id: number }>;
  }>;
  images?: ApiProductImage[];
  thumbnail?: { media?: { url?: string } } | null;
}

const mapGallery = (product: {
  images?: ApiProductImage[];
  thumbnail?: { media?: { url?: string } } | null;
}) => {
  const images = (product.images ?? [])
    .map((img) => ({
      id: img.id,
      url: img.media?.url ?? "",
      is_thumbnail: Boolean(img.is_thumbnail),
      variant_id: img.variant_id ?? null,
    }))
    .filter((img) => img.url !== "");

  return {
    images,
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
  imageFile?: File | null;
}

export default function AdminProductDetailPage() {
  const router = useRouter();
  const params = useParams();
  const identifier = params.identifier as string;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const mutateProduct = useAdminListMutation<AdminProductRow>("products", true);
  const { can, tenantId, loading: accessLoading } = useAdminAccess();
  const hasGrant = Boolean(tenantId) && !accessLoading && can("attributes.view");
  const attributesQuery = useAdminListQuery("attributes", undefined, hasGrant);
  const [categories, setCategories] = useState<Category[]>([]);
  const attributes = hasGrant ? adminRows<Attribute>(attributesQuery.data) : [];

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

  const [productImages, setProductImages] = useState<
    Array<{ id: number; url: string; is_thumbnail: boolean; variant_id: number | null }>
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
      const [productRes, catsRes] = await Promise.all([
        api.get(`/admin/products/${identifier}`),
        api.get("/admin/categories"),
      ]);

      const product = unwrapData<AdminProduct>(productRes.data);

      setCategories(unwrapList<Category>(catsRes.data));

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
    const gallery = mapGallery(unwrapData<AdminProduct>(res.data));
    setProductImages(gallery.images);
  };

  const handleUploadImages = async (files: FileList | null) => {
    if (!files?.length || !formData.id) return;

    setImageBusy(true);
    try {
      const startOrder = productImages.filter((image) => image.variant_id == null).length;
      const hasThumbnail = productImages.some(
        (image) => image.variant_id == null && image.is_thumbnail,
      );

      for (const [index, file] of Array.from(files).entries()) {
        const mediaData = new FormData();
        mediaData.append("file", file);
        mediaData.append("alt_text", formData.name || file.name);
        const mediaRes = await api.post("/admin/media", mediaData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id;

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
    if (submitting) return;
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

      const id = formData.id;
      const preview = updateAdminRow<AdminProductRow>(id, (product) => ({
        ...product,
        name: payload.name,
        slug: payload.slug ?? product.slug,
        brand: payload.brand ?? product.brand,
        base_price: payload.base_price,
        is_active: payload.is_active,
        category_id: payload.category_id,
        category: categories.find((category) => category.id === payload.category_id) ?? null,
        variants: formattedVariants.map((variant, index) => ({
          ...variant,
          id: "id" in variant && typeof variant.id === "number" ? variant.id : -index - 1,
        })),
      }), matchesAdminProduct);
      const saved = await mutateProduct(id, preview, async () => {
        const response = await api.put(`/admin/products/${id}`, payload, tenantId ? { headers: { "X-Tenant-Id": tenantId } } : undefined);
        return unwrapEntity<AdminProductRow>(response.data);
      }, (result) => (result ? updateAdminRow(id, (product: AdminProductRow) => ({ ...product, ...result }), matchesAdminProduct) : undefined));

      if (tenantId && can("products.update")) {
        const drafts: VariantImageDraft[] = [];
        const savedVariants = saved?.variants;
        const survivingIds = new Set((savedVariants ?? []).map((variant) => variant.id));
        for (const variant of variants) {
          if (!hasVariants || variant.isDeleted || variant.imageFile === undefined) continue;
          if (variant.id && savedVariants && !survivingIds.has(variant.id)) continue;
          const previousImageIds = variant.id ? productImages.filter((image) => image.variant_id === variant.id).map((image) => image.id) : [];
          drafts.push({ sku: variant.sku, variantId: variant.id, file: variant.imageFile ?? undefined, previousImageIds });
        }
        if (savedVariants) {
          for (const variant of variants) {
            if (!variant.id || survivingIds.has(variant.id) || drafts.some((draft) => draft.sku === variant.sku)) continue;
            const previousImageIds = productImages.filter((image) => image.variant_id === variant.id).map((image) => image.id);
            if (previousImageIds.length > 0) drafts.push({ sku: variant.sku, variantId: variant.id, previousImageIds });
          }
        }
        if (drafts.length > 0) {
          const altText = formData.name;
          const failed = await persistVariantImages({ productId: Number(id), savedVariants, drafts, altText, tenantId });
          if (failed.length > 0) {
            toast.warning(`Không thể cập nhật ảnh cho: ${failed.join(", ")}`);
            await fetchData();
            return;
          }
        }
      }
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
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link
          href="/admin/products"
          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Chỉnh sửa sản phẩm</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Cập nhật thông tin, thông số kỹ thuật và các biến thể SKU.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Thông tin chung */}
        <div className="admin-card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Package className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Thông tin chung
            </h2>
          </div>

          {/* Ảnh sản phẩm */}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {productImages
                .filter((image) => image.variant_id == null)
                .map((image) => (
                <div
                  key={image.id}
                  className="relative h-24 w-24 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 group"
                >
                  <Image
                    src={image.url}
                    alt="Ảnh sản phẩm"
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                  {image.is_thumbnail ? (
                    <span className="absolute bottom-1 left-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Ảnh chính
                    </span>
                  ) : null}
                  <div className="absolute inset-0 hidden items-center justify-center gap-1 bg-black/40 group-hover:flex">
                    {!image.is_thumbnail ? (
                      <button
                        type="button"
                        onClick={() => setMainImage(image.id)}
                        disabled={imageBusy}
                        className="rounded-md bg-white/90 p-1.5 text-slate-700 shadow-sm hover:text-emerald-600 disabled:opacity-50"
                        title="Đặt làm ảnh chính"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeProductImage(image.id)}
                      disabled={imageBusy}
                      className="rounded-md bg-white/90 p-1.5 text-slate-700 shadow-sm hover:text-rose-600 disabled:opacity-50"
                      title="Xóa ảnh"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={imageBusy}
                className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-emerald-400 hover:text-emerald-600 disabled:opacity-50"
              >
                {imageBusy ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <UploadCloud className="h-5 w-5" />
                )}
                <span className="text-xs">{imageBusy ? "Đang tải" : "Chọn ảnh"}</span>
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              JPEG/PNG/WebP, tối đa 10 MB mỗi ảnh. Di chuột lên ảnh để đặt ảnh chính hoặc xóa.
            </p>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => handleUploadImages(e.target.files)}
              className="hidden"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Tên sản phẩm *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="Ví dụ: Áo Phông Nam Cotton Cao Cấp"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Danh mục
              </label>
              <select
                value={formData.category_id}
                onChange={(e) =>
                  setFormData({ ...formData, category_id: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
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
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Thương hiệu (Brand)
              </label>
              <input
                type="text"
                value={formData.brand}
                onChange={(e) =>
                  setFormData({ ...formData, brand: e.target.value })
                }
                placeholder="Ví dụ: Coolmate, Apple, Asus..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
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
                placeholder="250000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900 font-semibold"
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
                placeholder="Tự sinh nếu để trống"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Mô tả chi tiết
              </label>
              <textarea
                rows={3}
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="Thông tin giới thiệu, hướng dẫn sử dụng, đặc điểm nổi bật..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({...formData, is_active: e.target.checked})}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Sản phẩm đang kích hoạt (Hiển thị trên store)
              </label>
            </div>
          </div>
        </div>

        {/* 2. Thông số kỹ thuật động (Specs JSON) */}
        <div className="admin-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Thông số sản phẩm
              </h2>
            </div>
            <button
              type="button"
              onClick={handleAddSpec}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" /> Thêm thông số
            </button>
          </div>

          <ProductSpecTemplateControls specs={specs} setSpecs={setSpecs}>
          <div className="space-y-3">
            {specs.map((spec, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder="Mã thuộc tính (VD: material, cpu, origin)"
                  value={spec.key}
                  onChange={(e) => handleSpecChange(idx, "key", e.target.value)}
                  className="w-1/3 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Giá trị (VD: 100% Cotton, Intel i7, Việt Nam)"
                  value={spec.value}
                  onChange={(e) => handleSpecChange(idx, "value", e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveSpec(idx)}
                  className="p-1.5 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          </ProductSpecTemplateControls>
        </div>

        {/* 3. Quản lý biến thể SKU */}
        <div className="admin-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Biến thể sản phẩm (SKU Variants)
              </h2>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={hasVariants}
                onChange={(e) => setHasVariants(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Sản phẩm có nhiều phiên bản (Size, Màu, Dung lượng)
            </label>
          </div>

          {hasVariants ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-500">
                  Tạo danh sách các SKU cụ thể kèm giá và tồn kho:
                </span>
                <button
                  type="button"
                  onClick={handleAddVariant}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-md hover:bg-emerald-100"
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
                  className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-700">
                      Biến thể #{displayIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveVariant(vIdx)}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <VariantImageField
                    file={variant.imageFile}
                    sku={variant.sku}
                    currentUrl={
                      typeof variant.id === "number"
                        ? productImages.find((image) => image.variant_id === variant.id)?.url
                        : undefined
                    }
                    onChange={(file) =>
                      setVariants((prev) =>
                        prev.map((item, index) =>
                          index === vIdx ? { ...item, imageFile: file } : item,
                        ),
                      )
                    }
                    disabled={submitting || accessLoading || !can("products.update")}
                    canUpload={can("media.upload")}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Mã SKU *
                      </label>
                      <input
                        type="text"
                        required
                        value={variant.sku}
                        onChange={(e) =>
                          handleVariantChange(vIdx, "sku", e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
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
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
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
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Attributes selection for this variant */}
                  {attributes.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Thuộc tính:
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {attributes.map((attr) => {
                          // Find selected value for this attribute if any
                          const selectedVal = variant.attribute_value_ids.find(id => attr.values.some(v => v.id === id));

                          return (
                          <div key={attr.id} className="flex items-center gap-1">
                            <span className="text-xs text-slate-500 font-medium">
                              {attr.name}:
                            </span>
                            <select
                              value={selectedVal || ""}
                              className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-900"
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
            <p className="text-xs text-slate-400">
              Sản phẩm đơn giản sẽ tự động tạo/cập nhật một biến thể chuẩn theo giá cơ bản.
            </p>
          )}
        </div>

        {/* Submit action */}
        <div className="flex justify-end gap-3">
          <Link
            href="/admin/products"
            className="px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Hủy bỏ
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 shadow-sm"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Lưu thay đổi
          </button>
        </div>
      </form>
    </div>
  );
}
