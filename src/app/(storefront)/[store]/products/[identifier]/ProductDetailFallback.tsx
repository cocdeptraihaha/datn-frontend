"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAddCartItemMutation, useBuyNowCheckout, useCartQuery } from "@/features/cart/queries";
import { useProductQuery } from "@/features/catalog/queries";
import { unwrapData } from "@/lib/apiEnvelope";
import StoreHeader from "@/components/storefront/StoreHeader";
import CartDrawer from "@/components/storefront/CartDrawer";
import { ProductReviews } from "@/components/storefront/ProductReviews";
import { useStorefrontSuspension } from "@/components/storefront/useStorefrontSuspension";
import { cartItemCount } from "@/features/storefront/cart/cart-math";
import ProductDescription from "@/features/storefront/product/ProductDescription";
import ProductGallery from "@/features/storefront/product/ProductGallery";
import ProductPurchaseButtons from "@/features/storefront/product/ProductPurchaseButtons";
import ProductQuantitySelector from "@/features/storefront/product/ProductQuantitySelector";
import ProductSummary from "@/features/storefront/product/ProductSummary";
import ProductVariantSelector from "@/features/storefront/product/ProductVariantSelector";
import RelatedProductsGrid from "@/features/storefront/product/RelatedProductsGrid";
import { useProductSelection } from "@/features/storefront/product/use-product-selection";
import { variantStockQuantity } from "@/features/storefront/product/variant-selection";
import type { ProductDetail } from "@/features/storefront/product/types";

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
  const { suspended, openForSales, notice } = useStorefrontSuspension();
  const cartBlocked = suspended || !openForSales;

  const product: ProductDetail | null = unwrapData<ProductDetail>(productQuery.data) ?? null;
  const loading = productQuery.isLoading;
  const addingToCart = addToCartMutation.isPending;
  const cartCount = cartItemCount(
    unwrapData<{ items?: { quantity: number }[] }>(cartQuery.data)?.items ?? [],
  );

  const [quantity, setQuantity] = useState<number>(1);
  const [cartOpen, setCartOpen] = useState<boolean>(false);

  const {
    selectedVariant,
    selectedOptions,
    selectedVariantId,
    selectedImage,
    galleryUrls,
    showGalleryThumbs,
    attributeGroups,
    optionColors,
    isOptionAvailable,
    optionStockState,
    handleSelectOption,
    resetSelection,
    setImageChoice,
  } = useProductSelection(product);

  const selectedStock = selectedVariant ? variantStockQuantity(selectedVariant) : 0;
  const maxQuantity = selectedStock;
  const clampedQuantity = Math.min(Math.max(1, quantity), Math.max(1, maxQuantity));

  useEffect(() => {
    if (!product) return;
    const price = selectedVariant ? Number(selectedVariant.price) : Number(product.base_price);
    const inStockNow = selectedVariant ? selectedStock > 0 : (product.variants ?? []).some((variant) => variantStockQuantity(variant) > 0);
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
  }, [product, selectedStock, selectedVariant, identifier]);

  const handleAddToCart = (buyNow = false) => {
    if (cartBlocked) {
      toast.error(notice?.message || "Cửa hàng đang tạm dừng nhận đơn.");
      return;
    }
    if (!selectedVariant || !product) {
      alert("Vui lòng chọn biến thể sản phẩm");
      return;
    }
    if (selectedStock <= 0) {
      return;
    }

    const qty = clampedQuantity;
    const payload = {
      variant_id: selectedVariant.id,
      quantity: qty,
      variant: {
        sku: selectedVariant.sku,
        price: selectedVariant.price,
        stock_quantity: selectedStock,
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
        { variant_id: selectedVariant.id, quantity: qty, variant: payload.variant },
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
  const inStock = selectedVariant ? selectedStock > 0 : false;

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
            <ProductGallery
              productId={product.id}
              productName={product.name}
              imageUrl={selectedImage}
              galleryUrls={galleryUrls}
              showGalleryThumbs={showGalleryThumbs}
              selectedVariantId={selectedVariantId}
              selectedImage={selectedImage}
              onSelectImage={setImageChoice}
            />

            <div className="flex flex-col justify-between space-y-6 max-sm:space-y-4">
              <div className="space-y-4 max-sm:space-y-3">
                <ProductSummary
                  product={product}
                  selectedVariant={selectedVariant}
                  currentPrice={currentPrice}
                  comparePrice={comparePrice}
                  inStock={inStock}
                />

                <ProductVariantSelector
                  attributeGroups={attributeGroups}
                  selectedOptions={selectedOptions}
                  optionColors={optionColors}
                  isOptionAvailable={isOptionAvailable}
                  optionStockState={optionStockState}
                  onSelectOption={handleSelectOption}
                  onReset={resetSelection}
                />

                <ProductQuantitySelector
                  quantity={clampedQuantity}
                  maxQuantity={maxQuantity}
                  onDecrease={() => setQuantity(Math.max(1, clampedQuantity - 1))}
                  onIncrease={() =>
                    setQuantity(
                      Math.min(clampedQuantity + 1, Math.max(1, maxQuantity)),
                    )
                  }
                />
              </div>

              <ProductPurchaseButtons
                addingToCart={addingToCart}
                inStock={inStock}
                cartBlocked={cartBlocked}
                blockedMessage={notice?.message || undefined}
                onAddToCart={handleAddToCart}
              />
            </div>
          </div>

          <ProductDescription product={product} />

          <div className="mt-12 pt-10 border-t border-tenant-foreground/10 max-sm:mt-8 max-sm:pt-6">
            <ProductReviews productId={product.id} />
          </div>

          <RelatedProductsGrid
            title="Sản phẩm liên quan"
            source="semantic"
            identifier={identifier}
            productId={product.id}
            productSlug={product.slug}
            limit={8}
            columns={4}
            showPrice
            className="mt-12 border-t border-tenant-foreground/10 pt-10 max-sm:mt-8 max-sm:pt-6"
          />
        </div>
      </main>

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}
