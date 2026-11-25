import { Toaster } from "sonner";
import { CustomerAuthProvider } from "@/components/storefront/CustomerAuthProvider";
import { CustomerLoginProvider } from "@/components/storefront/CustomerLoginProvider";

export default function StorefrontLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="storefront-layout">
      <CustomerAuthProvider>
        <CustomerLoginProvider>{children}</CustomerLoginProvider>
      </CustomerAuthProvider>
      <Toaster richColors position="top-center" />
    </div>
  );
}
