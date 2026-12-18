"use client";

import { useEffect, useState } from "react";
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
import { useStorefrontSuspension } from "@/components/storefront/useStorefrontSuspension";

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

export default function ProductDetailFallback({
  identifier,
}: {
  identifier: string;
}) {
  const router = useRouter();

  const productQuery = useProductQuery(identifier);
  const cartQuery = useCartQuery();
  const addToCartMutation = useAddCartItemMutation();
  const startBuyNow = useBuyNowCheckout();
  const { suspended, openForSales } = useStorefrontSuspension();
  const cartBlocked = suspended || !openForSales;

  const product: ProductDetail | null = unwrapData<ProductDetail>(productQuery.data) ?? null;
  const loading = productQuery.isLoading;
  const addingToCart = addToCartMutation.isPending;
  const cartCount: number = (unwrapData<{ items?: { quantity: number }[] }>(cartQuery.data)?.items ?? []).reduce(
    (total: number, item: { quantity: number }) => total + item.quantity,
    0,
  );

  const [quantity, setQuantity] = useState<number>(1);
  const [cartOpen, setCartOpen] = useState<boolean>(false);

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
    if (cartBlocked) {
      toast.error("Cửa hàng đang tạm dừng nhận đơn.");
      return;
    }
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
      const cartSession = startBuyNow(
        { variant_id: selectedVariant.id, quantity, variant: payload.variant },
        { onError },
      );
      router.push(`/checkout?buy_session=${encodeURIComponent(cartSession)}`);
      return;
    }

    setCartOpen(true);
    void addToCartMutation.mutateAsync(payload).catch(onError);
  };

  if (loading) {
    return (
      <div className="sf-canvas min-h-screen flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-tenant-foreground animate-spin" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="sf-canvas min-h-screen flex flex-col items-center justify-center p-6 max-sm:p-4 text-center">
        <AlertCircle className="w-12 h-12 text-rose-600 bg-rose-50 rounded-full p-2 mb-3" />
        <h2 className="text-xl font-bold text-tenant-foreground">Không tìm thấy sản phẩm</h2>
        <p className="text-sm sf-muted mt-1 mb-6 max-sm:break-words max-sm:text-base">Sản phẩm có thể đã bị xóa hoặc ngưng bán.</p>
        <Link
          href="/"
          className="px-6 py-2.5 bg-tenant-primary text-tenant-primary-foreground rounded-xl font-medium hover:bg-tenant-primary/90 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-background max-sm:inline-flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:px-4 max-sm:text-base"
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 max-sm:py-4">
        <div className="flex items-center gap-2 text-xs sf-muted mb-6 max-sm:mb-4 max-sm:min-w-0 max-sm:gap-1.5 max-sm:text-sm">
          <Link
            href="/"
            className="hover:text-tenant-foreground hover:underline underline-offset-2 transition-colors flex items-center gap-1 max-sm:inline-flex max-sm:min-h-11 max-sm:shrink-0 max-sm:items-center max-sm:px-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Trang chủ
          </Link>
          <span>/</span>
          {product.category && (
            <>
              <span className="hover:text-tenant-foreground max-sm:min-w-0 max-sm:max-w-32 max-sm:break-words max-sm:leading-snug">{product.category.name}</span>
              <span>/</span>
            </>
          )}
          <span className="text-tenant-foreground font-medium truncate max-w-xs max-sm:min-w-0 max-sm:max-w-full max-sm:flex-1">{product.name}</span>
        </div>

        <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm shadow-tenant-foreground/[0.03] overflow-hidden p-6 sm:p-10 max-sm:p-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 max-sm:gap-5">
            <div className="space-y-4 max-sm:space-y-3">
              <div className="aspect-square w-full rounded-2xl overflow-hidden bg-tenant-background border border-tenant-foreground/10 relative">
                <Image
                  src={selectedImage || defaultImage}
                  alt={product.name}
                  fill
                  className="object-cover object-center"
                />
              </div>

              {showGalleryThumbs && (
                <div className="flex gap-3 overflow-x-auto pb-2 max-sm:gap-2.5 max-sm:pb-1">
                  {galleryUrls.map((imgUrl) => (
                    <button
                      key={imgUrl}
                      onClick={() => setImageChoice({ productId: product.id, variantId: selectedVariantId, url: imgUrl })}
                      className={`relative w-20 h-20 rounded-xl overflow-hidden bg-tenant-background border-2 shrink-0 transition-all ${
                        selectedImage === imgUrl
                          ? "border-tenant-primary ring-2 ring-tenant-primary/20"
                          : "border-tenant-foreground/10 hover:border-tenant-foreground/20"
                      }`}
                    >
                      <Image src={imgUrl} alt="gallery" fill className="object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between space-y-6 max-sm:space-y-4">
              <div className="space-y-4 max-sm:space-y-3">
                {product.brand && (
                  <span className="text-xs font-bold uppercase tracking-wider text-tenant-primary-foreground bg-tenant-primary px-2.5 py-1 rounded-full max-sm:inline-flex max-sm:max-w-full max-sm:break-words max-sm:px-3 max-sm:py-1.5 max-sm:leading-snug">
                    {product.brand}
                  </span>
                )}

                <h1 className="text-2xl sm:text-3xl font-extrabold text-tenant-foreground tracking-tight max-sm:max-w-full max-sm:break-words max-sm:leading-tight">
                  {product.name}
                </h1>

                <div className="flex items-baseline gap-3 py-2 max-sm:flex-wrap max-sm:gap-x-2 max-sm:gap-y-1 max-sm:py-1">
                  <span className={`text-3xl sm:text-4xl font-black text-tenant-foreground max-sm:min-w-0 max-sm:break-words ${selectedVariant ? "max-sm:leading-tight" : "max-sm:text-base max-sm:font-semibold max-sm:leading-snug"}`}>
                    {selectedVariant
                      ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(currentPrice)
                      : "Chọn phiên bản để xem giá"}
                  </span>
                  {comparePrice && comparePrice > currentPrice && (
                    <span className="text-lg sf-muted line-through max-sm:text-sm">
                      {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(comparePrice)}
                    </span>
                  )}
                </div>

                <div className="text-xs font-semibold flex items-center gap-2 max-sm:flex-wrap max-sm:gap-1.5 max-sm:text-sm max-sm:leading-snug">
                  {!selectedVariant ? (
                    <span className="sf-muted max-sm:break-words max-sm:text-sm">Chọn phiên bản</span>
                  ) : inStock ? (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 flex items-center gap-1 max-sm:max-w-full max-sm:break-words max-sm:px-3 max-sm:py-1.5">
                      <Check className="w-4 h-4 max-sm:shrink-0" /> Còn hàng ({selectedVariant?.stock_quantity ?? 10} sản phẩm)
                    </span>
                  ) : (
                    <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700 flex items-center gap-1 max-sm:max-w-full max-sm:break-words max-sm:px-3 max-sm:py-1.5">
                      <AlertCircle className="w-4 h-4 max-sm:shrink-0" /> Tạm hết hàng
                    </span>
                  )}
                </div>

                {Object.keys(attributeGroups).length > 0 && (
                  <div className="space-y-4 pt-4 border-t border-tenant-foreground/10 max-sm:space-y-3 max-sm:pt-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => {
                          setImageChoice(null);
                          setOptionsChoice({ productId: product.id, options: {} });
                        }}
                        className="text-xs font-medium text-tenant-foreground/70 hover:text-tenant-foreground max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:px-2 max-sm:text-sm max-sm:leading-snug"
                      >
                        Bỏ lựa chọn
                      </button>
                    </div>
                    {Object.entries(attributeGroups).map(([attrKey, values]) => (
                      <div key={attrKey} className="space-y-2 max-sm:min-w-0 max-sm:space-y-1.5">
                        <label className="text-xs font-bold uppercase tracking-wider sf-muted max-sm:break-words max-sm:text-sm">
                          {attrKey}: <span className="text-tenant-foreground font-semibold max-sm:break-words">{selectedOptions[attrKey]}</span>
                        </label>
                        <div className="flex flex-wrap gap-2 max-sm:min-w-0 max-sm:gap-2.5">
                          {values.map((val) => {
                            const isSelected = selectedOptions[attrKey] === val;
                            return (
                              <button
                                key={val}
                                onClick={() => handleSelectOption(attrKey, val)}
                                disabled={!isOptionAvailable(attrKey, val)}
                                aria-pressed={isSelected}
                                className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-all disabled:opacity-40 disabled:cursor-not-allowed max-sm:inline-flex max-sm:min-h-12 max-sm:min-w-12 max-sm:max-w-full max-sm:items-center max-sm:justify-center max-sm:break-words max-sm:px-4 max-sm:py-2.5 max-sm:text-base max-sm:leading-snug ${
                                  isSelected
                                    ? "bg-tenant-primary text-tenant-primary-foreground border-tenant-primary shadow-sm shadow-tenant-primary/20"
                                    : "bg-tenant-surface text-tenant-foreground border-tenant-foreground/10 hover:border-tenant-foreground/20"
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

                <div className="space-y-2 pt-2 max-sm:space-y-1.5 max-sm:pt-1">
                  <label className="text-xs font-bold uppercase tracking-wider sf-muted max-sm:text-sm">Số lượng:</label>
                  <div className="flex items-center w-32 border border-tenant-foreground/10 rounded-xl overflow-hidden max-sm:min-h-12 max-sm:w-36">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      disabled={quantity <= 1}
                      className="w-10 h-10 flex items-center justify-center sf-muted hover:bg-tenant-background disabled:opacity-40 max-sm:h-12 max-sm:w-12 max-sm:shrink-0 max-sm:text-lg"
                    >
                      -
                    </button>
                    <span className="flex-1 text-center font-bold text-sm text-tenant-foreground max-sm:inline-flex max-sm:min-h-12 max-sm:min-w-0 max-sm:items-center max-sm:justify-center max-sm:text-base">{quantity}</span>
                    <button
                      onClick={() => setQuantity(quantity + 1)}
                      disabled={selectedVariant ? quantity >= selectedVariant.stock_quantity : false}
                      className="w-10 h-10 flex items-center justify-center sf-muted hover:bg-tenant-background disabled:opacity-40 max-sm:h-12 max-sm:w-12 max-sm:shrink-0 max-sm:text-lg"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-tenant-foreground/10 max-sm:pt-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-sm:gap-2.5">
                  <button
                    onClick={() => handleAddToCart(false)}
                    disabled={!inStock || addingToCart || cartBlocked}
                    className="w-full py-4 px-6 bg-tenant-primary/10 text-tenant-foreground font-bold rounded-2xl hover:bg-tenant-primary/20 transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:min-h-14 max-sm:px-4 max-sm:text-base max-sm:leading-snug"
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
                    disabled={!inStock || addingToCart || cartBlocked}
                    className="w-full py-4 px-6 bg-tenant-primary text-tenant-primary-foreground font-bold rounded-2xl hover:bg-tenant-primary/90 transition-colors shadow-lg shadow-tenant-primary/25 flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:min-h-14 max-sm:px-4 max-sm:text-base max-sm:leading-snug"
                  >
                    {addingToCart ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <ShoppingBag className="w-5 h-5" />
                    )}
                    {addingToCart ? "Đang xử lý..." : "Mua ngay"}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-4 text-center text-[11px] sf-muted border-t border-tenant-foreground/10 max-sm:gap-1.5 max-sm:pt-3 max-sm:text-sm max-sm:leading-snug">
                  <div className="flex flex-col items-center gap-1 max-sm:min-w-0 max-sm:break-words max-sm:gap-1.5">
                    <Truck className="w-4 h-4 sf-muted max-sm:h-5 max-sm:w-5 max-sm:shrink-0" />
                    <span>Giao toàn quốc</span>
                  </div>
                  <div className="flex flex-col items-center gap-1 max-sm:min-w-0 max-sm:break-words max-sm:gap-1.5">
                    <RotateCcw className="w-4 h-4 sf-muted max-sm:h-5 max-sm:w-5 max-sm:shrink-0" />
                    <span>Đổi trả 7 ngày</span>
                  </div>
                  <div className="flex flex-col items-center gap-1 max-sm:min-w-0 max-sm:break-words max-sm:gap-1.5">
                    <ShieldCheck className="w-4 h-4 sf-muted max-sm:h-5 max-sm:w-5 max-sm:shrink-0" />
                    <span>Chính hãng 100%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-10 border-t border-tenant-foreground/10 grid grid-cols-1 md:grid-cols-3 gap-8 max-sm:mt-8 max-sm:pt-6 max-sm:gap-6">
            <div className="md:col-span-2 space-y-4 max-sm:min-w-0 max-sm:space-y-3">
              <h3 className="text-lg font-bold text-tenant-foreground max-sm:break-words">Mô tả sản phẩm</h3>
              <div className="prose prose-sm sf-muted leading-relaxed whitespace-pre-line max-sm:break-words max-sm:text-base">
                {product.description || "Chưa có mô tả chi tiết cho sản phẩm này."}
              </div>
            </div>

            {product.specs && Object.keys(product.specs).length > 0 && (
              <div className="p-6 bg-tenant-background rounded-2xl border border-tenant-foreground/10 space-y-3 max-sm:min-w-0 max-sm:p-4 max-sm:space-y-2.5">
                <h4 className="text-sm font-bold text-tenant-foreground max-sm:break-words">Thông số kỹ thuật</h4>
                <div className="divide-y divide-tenant-foreground/10 text-xs max-sm:text-sm">
                  {Object.entries(product.specs).map(([specKey, specVal]) => (
                    <div key={specKey} className="py-2 flex justify-between gap-4 max-sm:gap-2 max-sm:py-2.5">
                      <span className="sf-muted font-medium max-sm:min-w-0 max-sm:break-words">{specKey}:</span>
                      <span className="text-tenant-foreground font-semibold text-right max-sm:min-w-0 max-sm:break-words">{String(specVal)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-12 pt-10 border-t border-tenant-foreground/10 max-sm:mt-8 max-sm:pt-6">
            <ProductReviews productId={product.id} />
          </div>
        </div>
      </main>

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}
