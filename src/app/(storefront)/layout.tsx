import type { CSSProperties } from "react";
import { Toaster } from "sonner";
import { CustomerAuthProvider } from "@/components/storefront/CustomerAuthProvider";
import { CustomerLoginProvider } from "@/components/storefront/CustomerLoginProvider";
import { StorefrontThemeProvider } from "@/components/storefront/StorefrontThemeProvider";
import { getPublishedStorefrontTheme } from "@/lib/storefront-theme-server";
import { getStorefrontThemeStyle } from "@/lib/storefront-theme";
import StorefrontOverlayHost from "@/components/storefront/StorefrontOverlayHost";

/**
 * The published palette and storefront banners are resolved on the server from
 * the request host and applied to the storefront wrapper, so the chrome,
 * commerce routes and Puck blocks share them from the first paint.
 */
export default async function StorefrontLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { theme, banners } = await getPublishedStorefrontTheme();
  const themeStyle = getStorefrontThemeStyle(theme) as CSSProperties | undefined;

  return (
    <div className="storefront-layout" style={themeStyle}>
      <CustomerAuthProvider>
        <CustomerLoginProvider>
          <StorefrontThemeProvider theme={theme} banners={banners}>
            {children}
            <StorefrontOverlayHost />
          </StorefrontThemeProvider>
        </CustomerLoginProvider>
      </CustomerAuthProvider>
      <Toaster richColors position="top-center" />
    </div>
  );
}
