"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
  UploadCloud,
  X,
} from "lucide-react";
import api from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import { matchesAdminProduct, type AdminProductRow } from "@/lib/admin-products";
import { insertAdminRow, temporaryAdminId, useAdminListMutation } from "@/lib/admin-list-mutations";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { adminRows, useAdminInvalidate, useAdminListQuery } from "@/lib/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import ProductSpecTemplateControls from "@/components/admin/ProductSpecTemplateControls";
import VariantImageField, { persistVariantImages } from "@/components/admin/VariantImageField";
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

export default function AdminNewProductPage() {
  const router = useRouter();
  const mutateProduct = useAdminListMutation<AdminProductRow>("products", true);
  const invalidateAdmin = useAdminInvalidate();
  const { can, tenantId, loading: accessLoading } = useAdminAccess();
  const hasGrant = Boolean(tenantId) && !accessLoading && can("attributes.view");
  const categoriesQuery = useAdminListQuery("categories");
  const attributesQuery = useAdminListQuery("attributes", undefined, hasGrant);
  const categories = adminRows<Category>(categoriesQuery.data);
  const attributes = hasGrant ? adminRows<Attribute>(attributesQuery.data) : [];

  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    setFocus,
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

  // Product gallery (uploaded to R2 via /admin/media)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<Array<{ file: File; preview: string }>>([]);
  const imagesRef = useRef<Array<{ file: File; preview: string }>>([]);
  const [submitting, setSubmitting] = useState(false);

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
    removeVariant(index);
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
            const upload = await compressImageForUpload(image.file);
            const mediaData = new FormData();
            mediaData.append("file", upload);
            mediaData.append("alt_text", values.name || image.file.name);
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

      const variantDrafts = values.hasVariants
        ? values.variants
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
              altText: values.name,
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
            : "Không thể tạo sản phẩm"),
      );
    } finally {
      setSubmitting(false);
    }
  };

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
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">Thêm sản phẩm mới</h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-0.5">
            Khai báo thông tin, thông số kỹ thuật và các biến thể SKU.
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

          <div>
            <div className="flex flex-wrap items-center gap-2">
              {images.map((image, index) => (
                <div
                  key={image.preview}
                  className="relative h-24 w-24 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] group"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.preview} alt={`Ảnh ${index + 1}`} className="h-full w-full object-cover" />
                  {index === 0 ? (
                    <span className="absolute bottom-1 left-1 rounded bg-[var(--app-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-primary-foreground)]">
                      Ảnh chính
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="absolute top-1 right-1 rounded-md bg-[var(--app-card)] p-1 text-[var(--app-muted-foreground)] shadow-sm hover:text-[var(--app-danger)]"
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
                  className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--app-input)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)] hover:border-[var(--app-focus)] hover:text-[var(--app-accent-foreground)]"
                >
                  <UploadCloud className="h-5 w-5" />
                  <span className="text-xs">Chọn ảnh</span>
                </button>
              ) : null}
            </div>
            <p className="mt-2 text-xs text-[var(--app-muted-foreground)]">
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

              {variantFields.map((field, idx) => {
                const variant = watchedVariants[idx];
                if (!variant) return null;

                return (
                <div
                  key={field.id}
                  className="p-4 bg-[var(--app-muted)] rounded-lg border border-[var(--app-border)] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-[var(--app-card-foreground)]">
                      Biến thể #{idx + 1}
                    </span>
                    <button
                      type="button"
                      aria-label={`Xóa biến thể ${idx + 1}`}
                      onClick={() => handleRemoveVariant(idx)}
                      className="text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {tenantId && can("products.update") && can("media.upload") && (
                    <VariantImageField
                      sku={variant.sku}
                      file={variant.imageFile}
                      onChange={(file) =>
                        setValue(`variants.${idx}.imageFile`, file, { shouldDirty: true })
                      }
                      disabled={submitting}
                    />
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`variant-${idx}-sku`} className="block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1">
                        Mã SKU *
                      </label>
                      <input
                        id={`variant-${idx}-sku`}
                        type="text"
                        required
                        aria-invalid={errors.variants?.[idx]?.sku ? true : undefined}
                        aria-describedby={errors.variants?.[idx]?.sku ? `variant-${idx}-sku-error` : undefined}
                        {...register(`variants.${idx}.sku`)}
                        className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)] font-mono"
                      />
                      <FormFieldError id={`variant-${idx}-sku-error`} message={errors.variants?.[idx]?.sku?.message} />
                    </div>
                    <div>
                      <label htmlFor={`variant-${idx}-price`} className="block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1">
                        Giá bán (VND) *
                      </label>
                      <input
                        id={`variant-${idx}-price`}
                        type="number"
                        min="0"
                        required
                        aria-invalid={errors.variants?.[idx]?.price ? true : undefined}
                        aria-describedby={errors.variants?.[idx]?.price ? `variant-${idx}-price-error` : undefined}
                        {...register(`variants.${idx}.price`, { setValueAs: nullableNumberInput })}
                        className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
                      />
                      <FormFieldError id={`variant-${idx}-price-error`} message={errors.variants?.[idx]?.price?.message} />
                    </div>
                    <div>
                      <label htmlFor={`variant-${idx}-stock`} className="block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1">
                        Tồn kho ban đầu
                      </label>
                      <input
                        id={`variant-${idx}-stock`}
                        type="number"
                        min="0"
                        aria-invalid={errors.variants?.[idx]?.stock_quantity ? true : undefined}
                        aria-describedby={errors.variants?.[idx]?.stock_quantity ? `variant-${idx}-stock-error` : undefined}
                        {...register(`variants.${idx}.stock_quantity`, { setValueAs: nullableNumberInput })}
                        className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
                      />
                      <FormFieldError id={`variant-${idx}-stock-error`} message={errors.variants?.[idx]?.stock_quantity?.message} />
                    </div>
                  </div>

                  {/* Attributes selection for this variant */}
                  {attributes.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1">
                        Chọn giá trị thuộc tính tương ứng:
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {attributes.map((attr) => (
                          <div key={attr.id} className="flex items-center gap-1">
                            <span className="text-xs text-[var(--app-muted-foreground)] font-medium">
                              {attr.name}:
                            </span>
                            <select
                              aria-label={`${attr.name} cho biến thể ${idx + 1}`}
                              className="text-xs border border-[var(--app-input)] rounded px-2 py-1 bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
                              value={variant.attribute_value_ids.find((id) => attr.values.some((v) => v.id === id)) ?? ""}
                              onChange={(e) => {
                                const valId = Number(e.target.value);
                                const current = variant.attribute_value_ids.filter(
                                  (id) => !attr.values.some((v) => v.id === id)
                                );
                                setValue(
                                  `variants.${idx}.attribute_value_ids`,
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
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )})}
            </div>
          ) : (
            <p className="text-xs text-[var(--app-muted-foreground)]">
              Sản phẩm đơn giản sẽ tự động tạo một biến thể chuẩn theo giá cơ bản.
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
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Lưu sản phẩm
          </button>
        </div>
      </form>
    </div>
  );
}
