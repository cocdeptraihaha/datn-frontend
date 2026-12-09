"use client";

import { useMemo } from "react";
import { useParams, usePathname } from "next/navigation";
import StorefrontBanners from "./StorefrontBanners";
import { useStorefrontTheme } from "./StorefrontThemeProvider";

export default function StorefrontOverlayHost() {
  const params = useParams();
  const pathname = usePathname();
  const { banners } = useStorefrontTheme();
  const shop = typeof params.store === "string" ? params.store : "";
  const isCartOrCheckout = pathname.startsWith("/cart") || pathname.startsWith("/checkout");

  const sticky = useMemo(
    () => banners.filter((banner) => banner.placement === "sticky"),
    [banners],
  );
  const popup = useMemo(
    () => banners.filter((banner) => banner.placement === "popup"),
    [banners],
  );

  if (isCartOrCheckout) {
    return null;
  }

  return (
    <>
      <StorefrontBanners placement="sticky" banners={sticky} shop={shop} />
      <StorefrontBanners placement="popup" banners={popup} shop={shop} />
    </>
  );
}
