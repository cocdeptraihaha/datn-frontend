import type { CSSProperties } from "react";
import { Toaster } from "sonner";
import { CustomerAuthProvider } from "@/components/storefront/CustomerAuthProvider";
import { CustomerLoginProvider } from "@/components/storefront/CustomerLoginProvider";
import { getPublishedStorefrontTheme } from "@/lib/storefront-theme-server";
import { getStorefrontThemeStyle } from "@/lib/storefront-theme";

/**
 * The published palette is resolved on the server from the request host and
 * applied as CSS variables on the storefront wrapper, so the chrome, commerce
 * routes and Puck blocks share it from the first paint (no client flash, no
 * cross-tenant cache).
 */
export default async function StorefrontLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const theme = await getPublishedStorefrontTheme();
  const themeStyle = getStorefrontThemeStyle(theme) as CSSProperties | undefined;

  return (
    <div className="storefront-layout" style={themeStyle}>
      <CustomerAuthProvider>
        <CustomerLoginProvider>{children}</CustomerLoginProvider>
      </CustomerAuthProvider>
      <Toaster richColors position="top-center" />
    </div>
  );
}
