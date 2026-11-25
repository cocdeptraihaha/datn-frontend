import { Toaster } from "sonner";
import { AppThemeSync } from "@/components/ui/AppThemeSync";

/**
 * Dark mode for this group is applied by the pre-paint script in the root
 * layout (`src/app/layout.tsx`) and kept in sync on client navigation by
 * `AppThemeSync`, which also keeps the storefront bright.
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
