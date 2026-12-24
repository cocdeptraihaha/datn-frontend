import MaintenanceGate from "@/components/MaintenanceGate";
import type { CSSProperties } from "react";
import { Toaster } from "sonner";
import { CustomerAuthProvider } from "@/components/storefront/CustomerAuthProvider";
import { CustomerLoginProvider } from "@/components/storefront/CustomerLoginProvider";
import { StorefrontThemeProvider } from "@/components/storefront/StorefrontThemeProvider";
import { getPublishedStorefrontTheme } from "@/lib/storefront-theme-server";
import { getStorefrontThemeStyle } from "@/lib/storefront-theme";
import StorefrontOverlayHost from "@/components/storefront/StorefrontOverlayHost";
import StorefrontChatWidget from "@/features/ai/storefront/StorefrontChatWidget";

export default async function StorefrontLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { theme, banners } = await getPublishedStorefrontTheme();
  const themeStyle = getStorefrontThemeStyle(theme) as CSSProperties | undefined;

  return (
    <MaintenanceGate scope="storefront">
      <div className="storefront-layout" style={themeStyle}>
        <CustomerAuthProvider>
          <StorefrontThemeProvider theme={theme} banners={banners}>
            <CustomerLoginProvider>
              {children}
              <StorefrontOverlayHost />
              <StorefrontChatWidget />
            </CustomerLoginProvider>
          </StorefrontThemeProvider>
        </CustomerAuthProvider>
        <Toaster richColors position="top-center" />
      </div>
    </MaintenanceGate>
  );
}
