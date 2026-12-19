"use client";

import Image from "next/image";
import { Package } from "lucide-react";
import {
  formatHeaderSearchPrice,
  headerSearchProductAvailability,
  headerSearchProductImageUrl,
  headerSearchProductPrice,
  type HeaderSearchProduct,
} from "./header-search-products";

interface HeaderSearchResultOptionProps {
  product: HeaderSearchProduct;
  isActive: boolean;
  optionId: string;
  onHover: () => void;
  onSelect: () => void;
}

export default function HeaderSearchResultOption({
  product,
  isActive,
  optionId,
  onHover,
  onSelect,
}: HeaderSearchResultOptionProps) {
  const imageUrl = headerSearchProductImageUrl(product);
  const availability = headerSearchProductAvailability(product);
  const price = headerSearchProductPrice(product);

  return (
    <li>
      <button
        id={optionId}
        type="button"
        role="option"
        aria-selected={isActive}
        onMouseEnter={onHover}
        onClick={onSelect}
        className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
          isActive
            ? "bg-tenant-primary text-tenant-primary-foreground"
            : "text-tenant-foreground hover:bg-tenant-background"
        }`}
      >
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg ${
            isActive
              ? "bg-tenant-surface/20 text-tenant-primary-foreground"
              : "bg-tenant-background text-tenant-foreground/60"
          }`}
        >
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt=""
              width={36}
              height={36}
              unoptimized
              className="h-full w-full object-cover"
            />
          ) : (
            <Package className="h-4 w-4" />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium max-sm:text-base">
            {product.name}
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className={`truncate text-xs max-sm:text-sm ${
                isActive ? "text-tenant-primary-foreground/80" : "sf-muted"
              }`}
            >
              {product.category?.name || product.brand || "Sản phẩm"}
            </span>
            {availability ? (
              <span
                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                  isActive
                    ? "bg-tenant-surface/20 text-tenant-primary-foreground"
                    : "bg-tenant-background text-tenant-foreground/70"
                }`}
              >
                {availability === "out" ? "Hết hàng" : "Còn hàng"}
              </span>
            ) : null}
          </span>
        </span>
        <span className="shrink-0 text-xs font-semibold max-sm:text-sm">
          {Number.isFinite(price) ? formatHeaderSearchPrice(price) : "Liên hệ"}
        </span>
      </button>
    </li>
  );
}
