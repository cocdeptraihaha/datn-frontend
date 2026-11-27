import { Toaster } from "sonner";
import { AppThemeSync } from "@/components/ui/AppThemeSync";

/**
 * The Sáng/Tối preference is applied by the pre-paint script in the root layout
 * (`src/app/layout.tsx`, full loads) and re-asserted on client navigation by
 * `AppThemeSync`, whose cleanup drops the attribute again when leaving the app
 * shell (the storefront must stay on its own light palette).
 */
export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="app-layout">
      <AppThemeSync />
      {children}
      <Toaster richColors position="top-right" />
    </div>
  );
}
