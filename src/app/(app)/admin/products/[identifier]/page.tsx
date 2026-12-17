"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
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
import { compressImageForUpload } from "@/lib/image-compression";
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
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildVariantPayloads,
  createEmptyProductForm,
  mapProductApiErrors,
  mapVariantPayloadIndexes,
  nullableNumberInput,
  productFormSchema,
  specsToRecord,
  type ProductFormValues,
} from "@/lib/product-form-schema";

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
    compare_at_price?: string | number | null;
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

const buildProductFormValues = (product: AdminProduct): ProductFormValues => {
  const specRows =
    product.specs && typeof product.specs === "object"
      ? Object.entries(product.specs).map(([key, value]) => ({
          key,
          value: String(value),
        }))
      : [];

  const variants = (product.variants ?? []).map((variant) => ({
    id: variant.id,
    sku: variant.sku,
    price: Number(variant.price ?? 0),
    compare_at_price:
      variant.compare_at_price == null ? null : Number(variant.compare_at_price),
    stock_quantity: Number(variant.stock_quantity ?? 0),
    attribute_value_ids: variant.attribute_values
      ? variant.attribute_values.map((attribute) => attribute.id)
      : [],
  }));

  return {
    name: product.name || "",
    slug: product.slug || "",
    category_id: product.category?.id?.toString() || "",
    brand: product.brand || "",
    base_price: product.base_price == null ? null : Number(product.base_price),
    description: product.description || "",
    is_active: product.is_active ?? true,
    hasVariants:
      variants.length > 0
        ? variants.length > 1 ||
          product.variants?.[0].sku !==
            `${(product.slug || product.name || "PRD").substring(0, 6).toUpperCase()}-DEF`
        : false,
    specs:
      specRows.length > 0
        ? specRows
        : [
            { key: "material", value: "" },
            { key: "origin", value: "" },
          ],
    variants,
  };
};

export default function AdminProductDetailPage() {
  const router = useRouter();
  const params = useParams();
  const identifier = params.identifier as string;

  const [loading, setLoading] = useState(true);
  const [productId, setProductId] = useState(0);
  const mutateProduct = useAdminListMutation<AdminProductRow>("products", true);
  const { can, tenantId, loading: accessLoading } = useAdminAccess();
  const hasGrant = Boolean(tenantId) && !accessLoading && can("attributes.view");
  const attributesQuery = useAdminListQuery("attributes", undefined, hasGrant);
  const [categories, setCategories] = useState<Category[]>([]);
  const attributes = hasGrant ? adminRows<Attribute>(attributesQuery.data) : [];

  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    setFocus,
    reset,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: createEmptyProductForm(),
    mode: "onTouched",
  });

  const {
    fields: specFields,
    append: appendSpec,
    remove: removeSpec,
  } = useFieldArray({ control, name: "specs" });
  const {
    fields: variantFields,
    append: appendVariant,
    remove: removeVariant,
  } = useFieldArray({ control, name: "variants" });

  const hasVariants = useWatch({ control, name: "hasVariants" });
  const watchedVariants = useWatch({ control, name: "variants" }) ?? [];
  const watchedSpecs = useWatch({ control, name: "specs" }) ?? [];

  const [productImages, setProductImages] = useState<
    Array<{ id: number; url: string; is_thumbnail: boolean; variant_id: number | null }>
  >([]);
  const [imageBusy, setImageBusy] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const hydratedRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const requestTenant = tenantId;
    const headers = requestTenant
      ? { headers: { "X-Tenant-Id": requestTenant } }
      : undefined;

    setLoading(true);
    try {
      const [productRes, catsRes] = await Promise.all([
        api.get(`/admin/products/${identifier}`, headers),
        api.get("/admin/categories", headers),
      ]);

      // A newer request (route or tenant changed) owns the UI now.
      if (requestId !== requestIdRef.current) return;

      const product = unwrapData<AdminProduct>(productRes.data);

      setCategories(unwrapList<Category>(catsRes.data));
      setProductId(product.id);
      setProductImages(mapGallery(product).images);

      // Hydrate once per tenant + product identity so a later refresh (for
      // example after a variant-image failure) never discards in-progress edits,
      // while switching tenant re-hydrates even when the route stays the same.
      const hydrationKey = `${requestTenant ?? ""}:${identifier}`;
      if (hydratedRef.current !== hydrationKey) {
        reset(buildProductFormValues(product));
        hydratedRef.current = hydrationKey;
      }
    } catch {
      if (requestId === requestIdRef.current) {
        toast.error("Không thể tải thông tin sản phẩm");
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [identifier, tenantId, reset]);

  useEffect(() => {
    const load = async () => {
      if (identifier) {
        await fetchData();
      }
    };
    load();
    return () => {
      // Unmount/tenant switch: ignore any response still in flight.
      requestIdRef.current += 1;
    };
  }, [identifier, fetchData]);

  const handleAddSpec = () => {
    appendSpec({ key: "", value: "" });
  };

  const handleAddVariant = () => {
    appendVariant({
      sku: `${getValues("name") ? getValues("name").substring(0, 3).toUpperCase() : "SKU"}-${Date.now().toString().slice(-4)}`,
      price: getValues("base_price") ?? 0,
      compare_at_price: null,
      stock_quantity: 10,
      attribute_value_ids: [],
    });
  };

  const handleRemoveVariant = (index: number) => {
    const variant = getValues(`variants.${index}`);
    if (variant?.id) {
      setValue(`variants.${index}.isDeleted`, true, {
        shouldDirty: true,
        shouldValidate: true,
      });
    } else {
      removeVariant(index);
    }
  };

  const refreshImages = async (id: number) => {
    const res = await api.get(`/admin/products/${id}`);
    const gallery = mapGallery(unwrapData<AdminProduct>(res.data));
    setProductImages(gallery.images);
  };

  const handleUploadImages = async (files: FileList | null) => {
    if (!files?.length || !productId) return;

    setImageBusy(true);
    try {
      const startOrder = productImages.filter((image) => image.variant_id == null).length;
      const hasThumbnail = productImages.some(
        (image) => image.variant_id == null && image.is_thumbnail,
      );

      for (const [index, file] of Array.from(files).entries()) {
        const upload = await compressImageForUpload(file);
        const mediaData = new FormData();
        mediaData.append("file", upload);
        mediaData.append("alt_text", getValues("name") || file.name);
        const mediaRes = await api.post("/admin/media", mediaData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id;

        if (!mediaId) throw new Error("Media upload failed");
        await api.post(`/admin/products/${productId}/images`, {
          media_id: mediaId,
          is_thumbnail: !hasThumbnail && index === 0,
          sort_order: startOrder + index,
        });
      }

      await refreshImages(productId);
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
      await api.patch(`/admin/products/${productId}/images/${imageId}`, { is_thumbnail: true });
      await refreshImages(productId);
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
      await api.delete(`/admin/products/${productId}/images/${imageId}`);
      await refreshImages(productId);
    } catch {
      toast.error("Không xóa được ảnh");
    } finally {
      setImageBusy(false);
    }
  };

  const onSubmit = async (values: ProductFormValues) => {
    if (submitting) return;
    setSubmitting(true);

    try {
      const specsObject = specsToRecord(values.specs);
      const formattedVariants = buildVariantPayloads(values);

      const payload = {
        name: values.name,
        slug: values.slug || undefined,
        category_id: values.category_id ? Number(values.category_id) : null,
        brand: values.brand || undefined,
        base_price: values.base_price ?? 0,
        description: values.description || undefined,
        specs: Object.keys(specsObject).length > 0 ? specsObject : undefined,
        is_active: values.is_active,
        variants: formattedVariants,
      };

      const id = productId;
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
        for (const variant of values.variants) {
          if (!values.hasVariants || variant.isDeleted || variant.imageFile === undefined) continue;
          if (variant.id && savedVariants && !survivingIds.has(variant.id)) continue;
          const previousImageIds = variant.id ? productImages.filter((image) => image.variant_id === variant.id).map((image) => image.id) : [];
          drafts.push({ sku: variant.sku, variantId: variant.id, file: variant.imageFile ?? undefined, previousImageIds });
        }
        if (savedVariants) {
          for (const variant of values.variants) {
            if (!variant.id || survivingIds.has(variant.id) || drafts.some((draft) => draft.sku === variant.sku)) continue;
            const previousImageIds = productImages.filter((image) => image.variant_id === variant.id).map((image) => image.id);
            if (previousImageIds.length > 0) drafts.push({ sku: variant.sku, variantId: variant.id, previousImageIds });
          }
        }
        if (drafts.length > 0) {
          const failed = await persistVariantImages({ productId: Number(id), savedVariants, drafts, altText: values.name, tenantId });
          if (failed.length > 0) {
            toast.warning(`Không thể cập nhật ảnh cho: ${failed.join(", ")}`);
            // Only the gallery changed; keep the merchant's in-progress form edits.
            await refreshImages(Number(id));
            return;
          }
        }
      }
      toast.success("Cập nhật sản phẩm thành công!");
      router.push("/admin/products");
    } catch (err: unknown) {
      const data = (err as {
        response?: {
          data?: {
            message?: string;
            errors?: Record<string, string[] | string>;
          };
        };
      }).response?.data;

      const mapped = mapProductApiErrors(data?.errors, {
        variantIndexMap: mapVariantPayloadIndexes(values),
      });
      for (const field of mapped.fields) {
        setError(field.path as Parameters<typeof setError>[0], {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as Parameters<typeof setFocus>[0]);
      }

      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Không thể cập nhật sản phẩm"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--app-accent-foreground)]" />
      </div>
    );
  }

  const activeVariants = watchedVariants
    .map((variant, index) => ({ variant, index }))
    .filter(({ variant }) => !variant.isDeleted);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link
          href="/admin/products"
          className="p-2 text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">Chỉnh sửa sản phẩm</h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-0.5">
            Cập nhật thông tin, thông số kỹ thuật và các biến thể SKU.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        {/* 1. Thông tin chung */}
        <div className="admin-card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[var(--app-border)] pb-3">
            <Package className="h-5 w-5 text-[var(--app-accent-foreground)]" />
            <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">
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
                  className="relative h-24 w-24 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] group"
                >
                  <Image
                    src={image.url}
                    alt="Ảnh sản phẩm"
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                  {image.is_thumbnail ? (
                    <span className="absolute bottom-1 left-1 rounded bg-[var(--app-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-primary-foreground)]">
                      Ảnh chính
                    </span>
                  ) : null}
                  <div className="absolute inset-0 hidden items-center justify-center gap-1 bg-[var(--app-overlay)] group-hover:flex">
                    {!image.is_thumbnail ? (
                      <button
                        type="button"
                        onClick={() => setMainImage(image.id)}
                        disabled={imageBusy}
                        className="rounded-md bg-[var(--app-card)] p-1.5 text-[var(--app-card-foreground)] shadow-sm hover:text-[var(--app-accent-foreground)] disabled:opacity-50"
                        title="Đặt làm ảnh chính"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeProductImage(image.id)}
                      disabled={imageBusy}
                      className="rounded-md bg-[var(--app-card)] p-1.5 text-[var(--app-card-foreground)] shadow-sm hover:text-[var(--app-danger)] disabled:opacity-50"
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
                className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--app-input)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)] hover:border-[var(--app-focus)] hover:text-[var(--app-accent-foreground)] disabled:opacity-50"
              >
                {imageBusy ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <UploadCloud className="h-5 w-5" />
                )}
                <span className="text-xs">{imageBusy ? "Đang tải" : "Chọn ảnh"}</span>
              </button>
            </div>
            <p className="mt-2 text-xs text-[var(--app-muted-foreground)]">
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
              <label htmlFor="product-name" className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                Tên sản phẩm *
              </label>
              <input
                id="product-name"
                type="text"
                required
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "product-name-error" : undefined}
                {...register("name")}
                placeholder="Ví dụ: Áo Phông Nam Cotton Cao Cấp"
                className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
              />
              <FormFieldError id="product-name-error" message={errors.name?.message} />
            </div>

            <div>
              <label htmlFor="product-category" className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                Danh mục
              </label>
              <select
                id="product-category"
                {...register("category_id")}
                className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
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
              <label htmlFor="product-brand" className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                Thương hiệu (Brand)
              </label>
              <input
                id="product-brand"
                type="text"
                aria-invalid={errors.brand ? true : undefined}
                aria-describedby={errors.brand ? "product-brand-error" : undefined}
                {...register("brand")}
                placeholder="Ví dụ: Coolmate, Apple, Asus..."
                className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
              />
              <FormFieldError id="product-brand-error" message={errors.brand?.message} />
            </div>

            <div>
              <label htmlFor="product-base-price" className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                Giá niêm yết cơ bản (VND) *
              </label>
              <input
                id="product-base-price"
                type="number"
                min="0"
                required
                aria-invalid={errors.base_price ? true : undefined}
                aria-describedby={errors.base_price ? "product-base-price-error" : undefined}
                {...register("base_price", { setValueAs: nullableNumberInput })}
                placeholder="250000"
                className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)] font-semibold"
              />
              <FormFieldError id="product-base-price-error" message={errors.base_price?.message} />
            </div>

            <div>
              <label htmlFor="product-slug" className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                Đường dẫn (Slug)
              </label>
              <input
                id="product-slug"
                type="text"
                aria-invalid={errors.slug ? true : undefined}
                aria-describedby={errors.slug ? "product-slug-error" : undefined}
                {...register("slug")}
                placeholder="Tự sinh nếu để trống"
                className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
              />
              <FormFieldError id="product-slug-error" message={errors.slug?.message} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="product-description" className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                Mô tả chi tiết
              </label>
              <textarea
                id="product-description"
                rows={3}
                {...register("description")}
                placeholder="Thông tin giới thiệu, hướng dẫn sử dụng, đặc điểm nổi bật..."
                className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="product-active" className="flex items-center gap-2 cursor-pointer text-sm font-medium text-[var(--app-card-foreground)]">
                <input
                  id="product-active"
                  type="checkbox"
                  {...register("is_active")}
                  className="rounded border-[var(--app-input)] text-[var(--app-accent-foreground)] focus:ring-[var(--app-focus)]"
                />
                Sản phẩm đang kích hoạt (Hiển thị trên store)
              </label>
            </div>
          </div>
        </div>

        {/* 2. Thông số kỹ thuật động (Specs JSON) */}
        <div className="admin-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[var(--app-accent-foreground)]" />
              <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">
                Thông số sản phẩm
              </h2>
            </div>
            <button
              type="button"
              onClick={handleAddSpec}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--app-accent-foreground)] hover:text-[var(--app-accent-foreground)]"
            >
              <Plus className="h-3.5 w-3.5" /> Thêm thông số
            </button>
          </div>

          <ProductSpecTemplateControls specs={watchedSpecs} setSpecs={(update) => {
            const current = getValues("specs");
            const next = typeof update === "function" ? update(current) : update;
            setValue("specs", next, { shouldDirty: true, shouldValidate: true });
          }}>
          <div className="space-y-3">
            {specFields.map((field, idx) => (
              <div key={field.id} className="flex items-center gap-3">
                <input
                  type="text"
                  aria-label={`Mã thông số ${idx + 1}`}
                  placeholder="Mã thuộc tính (VD: material, cpu, origin)"
                  {...register(`specs.${idx}.key`)}
                  className="w-1/3 px-3 py-1.5 text-xs border border-[var(--app-input)] rounded-lg bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
                />
                <input
                  type="text"
                  aria-label={`Giá trị thông số ${idx + 1}`}
                  placeholder="Giá trị (VD: 100% Cotton, Intel i7, Việt Nam)"
                  {...register(`specs.${idx}.value`)}
                  className="flex-1 px-3 py-1.5 text-xs border border-[var(--app-input)] rounded-lg bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
                />
                <button
                  type="button"
                  onClick={() => removeSpec(idx)}
                  className="p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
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
          <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-[var(--app-accent-foreground)]" />
              <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">
                Biến thể sản phẩm (SKU Variants)
              </h2>
            </div>
            <label htmlFor="product-has-variants" className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[var(--app-card-foreground)]">
              <input
                id="product-has-variants"
                type="checkbox"
                {...register("hasVariants")}
                className="rounded border-[var(--app-input)] text-[var(--app-accent-foreground)] focus:ring-[var(--app-focus)]"
              />
              Sản phẩm có nhiều phiên bản (Size, Màu, Dung lượng)
            </label>
          </div>

          {hasVariants ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs text-[var(--app-muted-foreground)]">
                  Tạo danh sách các SKU cụ thể kèm giá và tồn kho:
                </span>
                <button
                  type="button"
                  onClick={handleAddVariant}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[var(--app-accent)] text-[var(--app-accent-foreground)] rounded-md hover:brightness-95"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm biến thể SKU
                </button>
              </div>

              {activeVariants.map(({ variant, index: vIdx }, displayIdx) => (
                <div
                  key={variant.id ?? variantFields[vIdx]?.id ?? `temp-${vIdx}`}
                  className="p-4 bg-[var(--app-muted)] rounded-lg border border-[var(--app-border)] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-[var(--app-card-foreground)]">
                      Biến thể #{displayIdx + 1}
                    </span>
                    <button
                      type="button"
                      aria-label={`Xóa biến thể ${displayIdx + 1}`}
                      onClick={() => handleRemoveVariant(vIdx)}
                      className="text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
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
                      setValue(`variants.${vIdx}.imageFile`, file, { shouldDirty: true })
                    }
                    disabled={submitting || accessLoading || !can("products.update")}
                    canUpload={can("media.upload")}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`variant-${vIdx}-sku`} className="block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1">
                        Mã SKU *
                      </label>
                      <input
                        id={`variant-${vIdx}-sku`}
                        type="text"
                        required
                        aria-invalid={errors.variants?.[vIdx]?.sku ? true : undefined}
                        aria-describedby={errors.variants?.[vIdx]?.sku ? `variant-${vIdx}-sku-error` : undefined}
                        {...register(`variants.${vIdx}.sku`)}
                        className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)] font-mono"
                      />
                      <FormFieldError id={`variant-${vIdx}-sku-error`} message={errors.variants?.[vIdx]?.sku?.message} />
                    </div>
                    <div>
                      <label htmlFor={`variant-${vIdx}-price`} className="block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1">
                        Giá bán (VND) *
                      </label>
                      <input
                        id={`variant-${vIdx}-price`}
                        type="number"
                        min="0"
                        required
                        aria-invalid={errors.variants?.[vIdx]?.price ? true : undefined}
                        aria-describedby={errors.variants?.[vIdx]?.price ? `variant-${vIdx}-price-error` : undefined}
                        {...register(`variants.${vIdx}.price`, { setValueAs: nullableNumberInput })}
                        className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
                      />
                      <FormFieldError id={`variant-${vIdx}-price-error`} message={errors.variants?.[vIdx]?.price?.message} />
                    </div>
                    <div>
                      <label htmlFor={`variant-${vIdx}-stock`} className="block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1">
                        Tồn kho
                      </label>
                      <input
                        id={`variant-${vIdx}-stock`}
                        type="number"
                        min="0"
                        aria-invalid={errors.variants?.[vIdx]?.stock_quantity ? true : undefined}
                        aria-describedby={errors.variants?.[vIdx]?.stock_quantity ? `variant-${vIdx}-stock-error` : undefined}
                        {...register(`variants.${vIdx}.stock_quantity`, { setValueAs: nullableNumberInput })}
                        className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
                      />
                      <FormFieldError id={`variant-${vIdx}-stock-error`} message={errors.variants?.[vIdx]?.stock_quantity?.message} />
                    </div>
                  </div>

                  {/* Attributes selection for this variant */}
                  {attributes.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1">
                        Thuộc tính:
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {attributes.map((attr) => {
                          // Find selected value for this attribute if any
                          const selectedVal = variant.attribute_value_ids.find(id => attr.values.some(v => v.id === id));

                          return (
                          <div key={attr.id} className="flex items-center gap-1">
                            <span className="text-xs text-[var(--app-muted-foreground)] font-medium">
                              {attr.name}:
                            </span>
                            <select
                              aria-label={`${attr.name} cho biến thể ${displayIdx + 1}`}
                              value={selectedVal || ""}
                              className="text-xs border border-[var(--app-input)] rounded px-2 py-1 bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
                              onChange={(e) => {
                                const valId = Number(e.target.value);
                                const current = variant.attribute_value_ids.filter(
                                  (id) => !attr.values.some((v) => v.id === id)
                                );

                                setValue(
                                  `variants.${vIdx}.attribute_value_ids`,
                                  valId ? [...current, valId] : current,
                                  { shouldDirty: true, shouldValidate: true },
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
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--app-muted-foreground)]">
              Sản phẩm đơn giản sẽ tự động tạo/cập nhật một biến thể chuẩn theo giá cơ bản.
            </p>
          )}
        </div>

        {/* Submit action */}
        <div className="flex justify-end gap-3">
          <Link
            href="/admin/products"
            className="px-5 py-2.5 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors"
          >
            Hủy bỏ
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-medium text-[var(--app-primary-foreground)] bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 shadow-sm"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Lưu thay đổi
          </button>
        </div>
      </form>
    </div>
  );
}
