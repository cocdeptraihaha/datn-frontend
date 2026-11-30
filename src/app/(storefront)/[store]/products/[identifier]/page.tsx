"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, ShoppingBag, ShoppingCart, Check, ShieldCheck, Truck, RotateCcw, AlertCircle, Loader2 } from "lucide-react";
import {
  useAddCartItemMutation,
  useBuyNowCheckout,
  useCartQuery,
  useProductQuery,
} from "@/lib/queries";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import StoreHeader from "@/components/storefront/StoreHeader";
import CartDrawer from "@/components/storefront/CartDrawer";
import { ProductReviews } from "@/components/storefront/ProductReviews";

interface Variant {
  id: number;
  sku: string;
  price: string | number;
  compare_at_price?: string | number | null;
  stock_quantity: number;
  options_summary?: Record<string, string> | null;
  attribute_values?: Array<{
    id: number;
    value: string;
    label?: string;
    attribute?: { id: number; name: string; code: string };
  }>;
}

interface ProductDetail {
  id: number;
  name: string;
  slug: string;
  brand?: string | null;
  base_price: string | number;
  description?: string | null;
  specs?: Record<string, unknown> | null;
  category?: { id: number; name: string; slug: string } | null;
  thumbnail?: { variant_id?: number | null; media?: { url: string; original_name?: string } } | null;
  images?: Array<{ variant_id?: number | null; media?: { url: string; original_name?: string } }>;
  variants?: Variant[];
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ identifier: string }>;
}) {
  const router = useRouter();
  const resolvedParams = use(params);
  const identifier = resolvedParams.identifier;

  const productQuery = useProductQuery(identifier);
  const cartQuery = useCartQuery();
  const addToCartMutation = useAddCartItemMutation();
  const startBuyNow = useBuyNowCheckout();

  const product: ProductDetail | null = unwrapData<ProductDetail>(productQuery.data) ?? null;
  const loading = productQuery.isLoading;
  const addingToCart = addToCartMutation.isPending;
  const cartCount: number = (unwrapData<{ items?: { quantity: number }[] }>(cartQuery.data)?.items ?? []).reduce(
    (total: number, item: { quantity: number }) => total + item.quantity,
    0,
  );

  const [quantity, setQuantity] = useState<number>(1);
  const [cartOpen, setCartOpen] = useState<boolean>(false);

  // Selection lives in lightweight overrides scoped to the current product id;
  // defaults come from the query data, so no initialisation effect is needed.
  const [imageChoice, setImageChoice] = useState<{
    productId: number;
    variantId: number | null;
    url: string;
  } | null>(null);
  const [optionsChoice, setOptionsChoice] = useState<{ productId: number; options: Record<string, string> } | null>(null);

  const defaultVariant = product?.variants?.[0] ?? null;
  const defaultImage =
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=60";

  const explicitOptions =
    optionsChoice && product && optionsChoice.productId === product.id ? optionsChoice.options : null;
  const selectedVariant =
    explicitOptions === null
      ? defaultVariant
      : Object.keys(explicitOptions).length === 0
        ? null
        : product?.variants?.find((variant) => {
            const variantOptions = variant.options_summary ?? {};
            const variantEntries = Object.entries(variantOptions);
            const explicitEntries = Object.entries(explicitOptions);
            return (
              variantEntries.length === explicitEntries.length &&
              explicitEntries.every(([key, value]) => variantOptions[key] === value)
            );
          }) ?? null;
  const selectedOptions = explicitOptions ?? defaultVariant?.options_summary ?? {};
  const selectedVariantId = selectedVariant?.id ?? null;

  // Gallery records keep variant_id as a sibling of media. Variant images are
  // resolved separately so the product thumbnail strip only lists records that
  // were explicitly configured as shared (variant_id missing or null).
  const galleryEntries: Array<{
    variant_id?: number | null;
    media?: { url: string; original_name?: string };
  }> = product
    ? [product.thumbnail, ...(product.images ?? [])].flatMap((entry) => (entry ? [entry] : []))
    : [];
  const firstGalleryUrl = (entries: typeof galleryEntries): string | undefined =>
    entries
      .map((entry) => entry.media?.url)
      .find((url): url is string => typeof url === "string" && url.length > 0);
  const selectedVariantImage =
    selectedVariantId === null
      ? undefined
      : firstGalleryUrl(galleryEntries.filter((entry) => entry.variant_id === selectedVariantId));
  const galleryUrls = Array.from(
    new Set(
      galleryEntries
        .filter((entry) => entry.variant_id === null || entry.variant_id === undefined)
        .map((entry) => entry.media?.url)
        .filter((url): url is string => typeof url === "string" && url.length > 0),
    ),
  );
  const variantDefaultImage = selectedVariantImage ?? galleryUrls[0] ?? defaultImage;
  const showGalleryThumbs =
    galleryUrls.length > 1 ||
    (galleryUrls.length === 1 && galleryUrls[0] !== variantDefaultImage);
  const selectedImage =
    imageChoice &&
    product &&
    imageChoice.productId === product.id &&
    imageChoice.variantId === selectedVariantId &&
    galleryUrls.includes(imageChoice.url)
      ? imageChoice.url
      : variantDefaultImage;
  const isOptionAvailable = (key: string, value: string): boolean => {
    const variants = product?.variants;
    if (!variants?.length) return false;
    const requiredEntries = Object.entries({ ...selectedOptions, [key]: value });
    return variants.some((variant) => {
      const variantOptions = variant.options_summary ?? {};
      return requiredEntries.every(([k, v]) => variantOptions[k] === v);
    });
  };

  // JSON-LD is injected imperatively: React 19 never executes a <script>
  // rendered on the client from a component.
  useEffect(() => {
    if (!product) return;
    const price = selectedVariant ? Number(selectedVariant.price) : Number(product.base_price);
    const inStockNow = selectedVariant ? selectedVariant.stock_quantity > 0 : true;
    const images = [
      product.thumbnail?.media?.url,
      ...(product.images?.map((img) => img.media?.url) || []),
    ].filter(Boolean);
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      image: images,
      description: product.description || `Mua ${product.name} chính hãng với giá tốt nhất.`,
      brand: {
        "@type": "Brand",
        name: product.brand || "Khác",
      },
      offers: {
        "@type": "Offer",
        url: `https://tenantify.com/products/${identifier}`,
        priceCurrency: "VND",
        price,
        availability: inStockNow
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      },
    });
    document.head.appendChild(script);
    return () => script.remove();
  }, [product, selectedVariant, identifier]);

  // Extract distinct attribute keys and values available for selection
  const attributeGroups: Record<string, string[]> = {};
  if (product?.variants) {
    product.variants.forEach((v) => {
      if (v.options_summary) {
        Object.entries(v.options_summary).forEach(([attrKey, val]) => {
          if (!attributeGroups[attrKey]) {
            attributeGroups[attrKey] = [];
          }
          if (!attributeGroups[attrKey].includes(val)) {
            attributeGroups[attrKey].push(val);
          }
        });
      }
    });
  }

  // Handle choosing option value
  const handleSelectOption = (attrKey: string, val: string) => {
    if (!product) return;
    if (!isOptionAvailable(attrKey, val)) return;

    setImageChoice(null);
    setOptionsChoice({
      productId: product.id,
      options: { ...selectedOptions, [attrKey]: val },
    });
  };

  const handleAddToCart = (buyNow = false) => {
    if (!selectedVariant || !product) {
      alert("Vui lòng chọn biến thể sản phẩm");
      return;
    }

    if (selectedVariant.stock_quantity < quantity) {
      alert(`Số lượng trong kho không đủ (chỉ còn ${selectedVariant.stock_quantity} sản phẩm)`);
      return;
    }

    const payload = {
      variant_id: selectedVariant.id,
      quantity,
      // Snapshot only for the optimistic cart row; not sent to the API.
      variant: {
        sku: selectedVariant.sku,
        price: selectedVariant.price,
        stock_quantity: selectedVariant.stock_quantity,
        options_summary: selectedVariant.options_summary ?? null,
        product: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          thumbnail: product.thumbnail ?? null,
        },
      },
    };

    const onError = (err: unknown) =>
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ||
          "Không thể thêm vào giỏ hàng",
      );

    if (buyNow) {
      // The hook opens the throwaway cart session, seeds the checkout cache
      // from this snapshot and fires the add request in the background, so we
      // can navigate immediately; /checkout re-renders with server prices once
      // the request settles.
      const cartSession = startBuyNow(
        { variant_id: selectedVariant.id, quantity, variant: payload.variant },
        { onError },
      );
      router.push(`/checkout?buy_session=${encodeURIComponent(cartSession)}`);
      return;
    }

    // Open the drawer right away; the optimistic cart row renders instantly
    // while the slow backend request completes in the background.
    setCartOpen(true);
    void addToCartMutation.mutateAsync(payload).catch(onError);
  };

  if (loading) {
    return (
      <div className="sf-canvas min-h-screen flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-tenant-primary animate-spin" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="sf-canvas min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
        <h2 className="text-xl font-bold text-tenant-foreground">Không tìm thấy sản phẩm</h2>
        <p className="text-sm text-gray-500 mt-1 mb-6">Sản phẩm có thể đã bị xóa hoặc ngưng bán.</p>
        <Link
          href="/"
          className="px-6 py-2.5 bg-tenant-primary text-tenant-primary-foreground rounded-xl font-medium hover:bg-tenant-primary/90 transition-colors"
        >
          Quay lại cửa hàng
        </Link>
      </div>
    );
  }

  const currentPrice = selectedVariant ? Number(selectedVariant.price) : Number(product.base_price);
  const comparePrice = selectedVariant?.compare_at_price ? Number(selectedVariant.compare_at_price) : null;
  const inStock = selectedVariant ? selectedVariant.stock_quantity > 0 : false;

  return (
    <div className="sf-canvas min-h-screen flex flex-col">
      <title>{`${product.name} | Mua sắm ngay`}</title>
      <meta name="description" content={product.description ? product.description.substring(0, 160) : `Mua ${product.name} chính hãng với giá tốt nhất.`} />
      <StoreHeader cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-6">
          <Link href="/" className="hover:text-tenant-primary flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Trang chủ
          </Link>
          <span>/</span>
          {product.category && (
            <>
              <span className="hover:text-gray-700">{product.category.name}</span>
              <span>/</span>
            </>
          )}
          <span className="text-tenant-foreground font-medium truncate max-w-xs">{product.name}</span>
        </div>

        <div className="bg-tenant-surface rounded-3xl border border-gray-100 shadow-sm overflow-hidden p-6 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14">
            {/* Gallery Section */}
            <div className="space-y-4">
              <div className="aspect-square w-full rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 relative">
                <Image
                  src={selectedImage || "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800"}
                  alt={product.name}
                  fill
                  className="object-cover object-center"
                />
              </div>

              {showGalleryThumbs && (
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {galleryUrls.map((imgUrl) => (
                    <button
                      key={imgUrl}
                      onClick={() => setImageChoice({ productId: product.id, variantId: selectedVariantId, url: imgUrl })}
                      className={`relative w-20 h-20 rounded-xl overflow-hidden bg-gray-50 border-2 shrink-0 transition-all ${
                        selectedImage === imgUrl
                          ? "border-tenant-primary ring-2 ring-tenant-primary/20"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <Image src={imgUrl} alt="gallery" fill className="object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Meta & Selector */}
            <div className="flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                {product.brand && (
                  <span className="text-xs font-bold uppercase tracking-wider text-tenant-primary bg-tenant-primary/10 px-2.5 py-1 rounded-full">
                    {product.brand}
                  </span>
                )}

                <h1 className="text-2xl sm:text-3xl font-extrabold text-tenant-foreground tracking-tight">
                  {product.name}
                </h1>

                {/* Price Display */}
                <div className="flex items-baseline gap-3 py-2">
                  <span className="text-3xl sm:text-4xl font-black text-tenant-foreground">
                    {selectedVariant
                      ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(currentPrice)
                      : "Chọn phiên bản để xem giá"}
                  </span>
                  {comparePrice && comparePrice > currentPrice && (
                    <span className="text-lg text-gray-400 line-through">
                      {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(comparePrice)}
                    </span>
                  )}
                </div>

                {/* Stock info */}
                <div className="text-xs font-semibold flex items-center gap-2">
                  {!selectedVariant ? (
                    <span className="text-gray-500">Chọn phiên bản</span>
                  ) : inStock ? (
                    <span className="text-emerald-600 flex items-center gap-1">
                      <Check className="w-4 h-4" /> Còn hàng ({selectedVariant?.stock_quantity ?? 10} sản phẩm)
                    </span>
                  ) : (
                    <span className="text-rose-600 flex items-center gap-1">
                      <AlertCircle className="w-4 h-4" /> Tạm hết hàng
                    </span>
                  )}
                </div>

                {/* EAV Variant Attributes Selector */}
                {Object.keys(attributeGroups).length > 0 && (
                  <div className="space-y-4 pt-4 border-t border-gray-100">
                    <div className="flex justify-end">
                      <button
                        onClick={() => {
                          setImageChoice(null);
                          setOptionsChoice({ productId: product.id, options: {} });
                        }}
                        className="text-xs font-medium text-gray-500 hover:text-tenant-foreground"
                      >
                        Bỏ lựa chọn
                      </button>
                    </div>
                    {Object.entries(attributeGroups).map(([attrKey, values]) => (
                      <div key={attrKey} className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-gray-600">
                          {attrKey}: <span className="text-tenant-foreground font-semibold">{selectedOptions[attrKey]}</span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {values.map((val) => {
                            const isSelected = selectedOptions[attrKey] === val;
                            return (
                              <button
                                key={val}
                                onClick={() => handleSelectOption(attrKey, val)}
                                disabled={!isOptionAvailable(attrKey, val)}
                                aria-pressed={isSelected}
                                className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                                  isSelected
                                    ? "bg-tenant-primary text-tenant-primary-foreground border-tenant-primary shadow-sm shadow-tenant-primary/20"
                                    : "bg-tenant-surface text-gray-700 border-gray-200 hover:border-gray-300"
                                }`}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quantity */}
                <div className="space-y-2 pt-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-600">Số lượng:</label>
                  <div className="flex items-center w-32 border border-gray-200 rounded-xl overflow-hidden">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      disabled={quantity <= 1}
                      className="w-10 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="flex-1 text-center font-bold text-sm text-tenant-foreground">{quantity}</span>
                    <button
                      onClick={() => setQuantity(quantity + 1)}
                      disabled={selectedVariant ? quantity >= selectedVariant.stock_quantity : false}
                      className="w-10 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-4 border-t border-gray-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => handleAddToCart(false)}
                    disabled={!inStock || addingToCart}
                    className="w-full py-4 px-6 bg-tenant-primary/10 text-tenant-primary font-bold rounded-2xl hover:bg-tenant-primary/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {addingToCart ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <ShoppingCart className="w-5 h-5" />
                    )}
                    {addingToCart ? "Đang thêm..." : "Thêm vào giỏ"}
                  </button>

                  <button
                    onClick={() => handleAddToCart(true)}
                    disabled={!inStock || addingToCart}
                    className="w-full py-4 px-6 bg-tenant-primary text-tenant-primary-foreground font-bold rounded-2xl hover:bg-tenant-primary/90 transition-colors shadow-lg shadow-tenant-primary/25 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {addingToCart ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <ShoppingBag className="w-5 h-5" />
                    )}
                    {addingToCart ? "Đang xử lý..." : "Mua ngay"}
                  </button>
                </div>

                {/* Assurance points */}
                <div className="grid grid-cols-3 gap-2 pt-4 text-center text-[11px] text-gray-500 border-t border-gray-100">
                  <div className="flex flex-col items-center gap-1">
                    <Truck className="w-4 h-4 text-gray-400" />
                    <span>Giao toàn quốc</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <RotateCcw className="w-4 h-4 text-gray-400" />
                    <span>Đổi trả 7 ngày</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-gray-400" />
                    <span>Chính hãng 100%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Description & Specs Tab */}
          <div className="mt-12 pt-10 border-t border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2 space-y-4">
              <h3 className="text-lg font-bold text-tenant-foreground">Mô tả sản phẩm</h3>
              <div className="prose prose-sm text-gray-600 leading-relaxed whitespace-pre-line">
                {product.description || "Chưa có mô tả chi tiết cho sản phẩm này."}
              </div>
            </div>

            {/* Dynamic Hybrid Specs */}
            {product.specs && Object.keys(product.specs).length > 0 && (
              <div className="p-6 bg-gray-50 rounded-2xl border border-gray-100 space-y-3">
                <h4 className="text-sm font-bold text-tenant-foreground">Thông số kỹ thuật</h4>
                <div className="divide-y divide-gray-200 text-xs">
                  {Object.entries(product.specs).map(([specKey, specVal]) => (
                    <div key={specKey} className="py-2 flex justify-between gap-4">
                      <span className="text-gray-500 font-medium">{specKey}:</span>
                      <span className="text-tenant-foreground font-semibold text-right">{String(specVal)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Reviews Section */}
          <div className="mt-12 pt-10 border-t border-gray-100">
            <ProductReviews productId={product.id} />
          </div>
        </div>
      </main>

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}
