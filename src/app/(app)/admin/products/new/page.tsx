"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Loader2,
  Package,
  Layers,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import api from "@/lib/api";
import { matchesAdminProduct, type AdminProductRow } from "@/lib/admin-products";
import { insertAdminRow, temporaryAdminId, useAdminListMutation } from "@/lib/admin-list-mutations";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { adminRows, useAdminInvalidate, useAdminListQuery } from "@/lib/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import ProductSpecTemplateControls from "@/components/admin/ProductSpecTemplateControls";
import VariantImageField, { persistVariantImages } from "@/components/admin/VariantImageField";
import { toast } from "sonner";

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

const MAX_PRODUCT_IMAGES = 8;

interface VariantInput {
  sku: string;
  price: string;
  compare_at_price?: string;
  stock_quantity: string;
  attribute_value_ids: number[];
  options_label?: string;
  imageFile?: File | null;
}

export default function AdminNewProductPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const mutateProduct = useAdminListMutation<AdminProductRow>("products", true);
  const invalidateAdmin = useAdminInvalidate();
  const { can, tenantId, loading: accessLoading } = useAdminAccess();
  const hasGrant = Boolean(tenantId) && !accessLoading && can("attributes.view");
  const categoriesQuery = useAdminListQuery("categories");
  const attributesQuery = useAdminListQuery("attributes", undefined, hasGrant);
  const categories = adminRows<Category>(categoriesQuery.data);
  const attributes = hasGrant ? adminRows<Attribute>(attributesQuery.data) : [];

  // Base product fields
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    category_id: "",
    brand: "",
    base_price: "",
    description: "",
    is_active: true,
  });

  // Dynamic Specs (EAV Hybrid Key-Value)
  const [specs, setSpecs] = useState<Array<{ key: string; value: string }>>([
    { key: "material", value: "" },
    { key: "origin", value: "" },
  ]);

  // Variants management
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState<VariantInput[]>([]);

  // Product gallery (uploaded to R2 via /admin/media)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<Array<{ file: File; preview: string }>>([]);
  const imagesRef = useRef<Array<{ file: File; preview: string }>>([]);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    return () => {
      imagesRef.current.forEach((image) => URL.revokeObjectURL(image.preview));
    };
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const next = [
      ...images,
      ...files.map((file) => ({ file, preview: URL.createObjectURL(file) })),
    ];

    if (next.length > MAX_PRODUCT_IMAGES) {
      toast.warning(`Chỉ chọn tối đa ${MAX_PRODUCT_IMAGES} ảnh.`);
      next.slice(MAX_PRODUCT_IMAGES).forEach((image) => URL.revokeObjectURL(image.preview));
    }

    setImages(next.slice(0, MAX_PRODUCT_IMAGES));
    e.target.value = "";
  };

  const removeImage = (index: number) => {
    URL.revokeObjectURL(images[index].preview);
    setImages(images.filter((_, i) => i !== index));
  };

  useEffect(() => {
    if (categoriesQuery.isError || attributesQuery.isError) {
      toast.error("Không thể tải danh mục và thuộc tính");
    }
  }, [categoriesQuery.isError, attributesQuery.isError]);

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
    setVariants(variants.filter((_, i) => i !== idx));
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

      // Format variants payload
      let formattedVariants = undefined;
      if (hasVariants && variants.length > 0) {
        formattedVariants = variants.map((v) => ({
          sku: v.sku,
          price: Number(v.price),
          compare_at_price: v.compare_at_price ? Number(v.compare_at_price) : null,
          stock_quantity: Number(v.stock_quantity) || 0,
          attribute_value_ids: v.attribute_value_ids,
        }));
      } else {
        // Create default default variant if no custom variants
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

      const id = temporaryAdminId();
      const draft: AdminProductRow = {
        ...payload,
        id,
        slug: payload.slug ?? "",
        brand: payload.brand ?? null,
        category: categories.find((category) => category.id === payload.category_id),
        variants: formattedVariants.map((variant, index) => ({ ...variant, id: -index - 1 })),
      };

      const saved = await mutateProduct(id, insertAdminRow(draft, matchesAdminProduct), async () => {
        const response = await api.post("/admin/products", payload, {
          headers: { "X-Tenant-Id": tenantId },
        });
        return unwrapEntity<AdminProductRow>(response.data);
      }, (product) => product ? insertAdminRow(product, matchesAdminProduct) : undefined);
      const productId = saved?.id;

      if (images.length > 0 && productId) {
        try {
          for (const [index, image] of images.entries()) {
            const mediaData = new FormData();
            mediaData.append("file", image.file);
            mediaData.append("alt_text", formData.name || image.file.name);
            const mediaRes = await api.post("/admin/media", mediaData, {
              headers: { "Content-Type": "multipart/form-data", "X-Tenant-Id": tenantId },
            });
            const mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id;

            if (!mediaId) throw new Error("Media upload failed");
            await api.post(`/admin/products/${productId}/images`, {
              media_id: mediaId,
              is_thumbnail: index === 0,
              sort_order: index,
            }, { headers: { "X-Tenant-Id": tenantId } });
          }
        } catch {
          toast.warning("Đã tạo sản phẩm nhưng không tải đủ ảnh. Thêm ảnh lại trong trang sửa sản phẩm.");
        } finally {
          invalidateAdmin("products", true);
        }
      }

      const variantDrafts = hasVariants
        ? variants
            .filter((variant) => variant.imageFile)
            .map((variant) => ({ sku: variant.sku.trim(), file: variant.imageFile as File }))
        : [];

      if (variantDrafts.length > 0) {
        if (!productId || !tenantId || !can("products.update") || !can("media.upload")) {
          toast.warning("Đã tạo sản phẩm nhưng chưa thể lưu ảnh biến thể.");
        } else {
          let failedSkus: string[] = [];
          try {
            failedSkus = await persistVariantImages({
              productId,
              savedVariants: saved?.variants,
              drafts: variantDrafts,
              altText: formData.name,
              tenantId,
            });
          } catch {
            failedSkus = variantDrafts.map((draft) => draft.sku);
          } finally {
            invalidateAdmin("products", true);
          }

          if (failedSkus.length > 0) {
            toast.warning(`Đã tạo sản phẩm nhưng ảnh biến thể chưa lưu: ${failedSkus.join(", ")}. Thêm ảnh trong trang sửa sản phẩm.`);
            router.replace(`/admin/products/${productId}`);
            return;
          }
        }
      }

      toast.success("Tạo sản phẩm thành công!");
      router.push("/admin/products");
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Không thể tạo sản phẩm");
    } finally {
      setSubmitting(false);
    }
  };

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
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Thêm sản phẩm mới</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Khai báo thông tin, thông số kỹ thuật và các biến thể SKU.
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

          <div>
            <div className="flex flex-wrap items-center gap-2">
              {images.map((image, index) => (
                <div
                  key={image.preview}
                  className="relative h-24 w-24 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 group"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.preview} alt={`Ảnh ${index + 1}`} className="h-full w-full object-cover" />
                  {index === 0 ? (
                    <span className="absolute bottom-1 left-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Ảnh chính
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="absolute top-1 right-1 rounded-md bg-white/90 p-1 text-slate-600 shadow-sm hover:text-rose-600"
                    title="Bỏ ảnh"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              {images.length < MAX_PRODUCT_IMAGES ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-emerald-400 hover:text-emerald-600"
                >
                  <UploadCloud className="h-5 w-5" />
                  <span className="text-xs">Chọn ảnh</span>
                </button>
              ) : null}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              JPEG/PNG/WebP, tối đa 10 MB mỗi ảnh, tối đa {MAX_PRODUCT_IMAGES} ảnh. Ảnh đầu tiên là ảnh chính.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleImageChange}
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

              {variants.map((variant, vIdx) => (
                <div
                  key={vIdx}
                  className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-700">
                      Biến thể #{vIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveVariant(vIdx)}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {tenantId && can("products.update") && can("media.upload") && (
                    <VariantImageField
                      sku={variant.sku}
                      file={variant.imageFile}
                      onChange={(file) =>
                        setVariants((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === vIdx ? { ...row, imageFile: file } : row,
                          ),
                        )
                      }
                      disabled={submitting}
                    />
                  )}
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
                        Tồn kho ban đầu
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
                        Chọn giá trị thuộc tính tương ứng:
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {attributes.map((attr) => (
                          <div key={attr.id} className="flex items-center gap-1">
                            <span className="text-xs text-slate-500 font-medium">
                              {attr.name}:
                            </span>
                            <select
                              className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-900"
                              onChange={(e) => {
                                const valId = Number(e.target.value);
                                if (!valId) return;
                                const current = variant.attribute_value_ids.filter(
                                  (id) =>
                                    !attr.values.some((v) => v.id === id)
                                );
                                handleVariantChange(vIdx, "attribute_value_ids", [
                                  ...current,
                                  valId,
                                ]);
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
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Sản phẩm đơn giản sẽ tự động tạo một biến thể chuẩn theo giá cơ bản.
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
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Lưu sản phẩm
          </button>
        </div>
      </form>
    </div>
  );
}
