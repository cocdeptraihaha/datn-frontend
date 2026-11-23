import { CustomerAuthProvider } from "@/components/storefront/CustomerAuthProvider";

export default function StorefrontLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="storefront-layout">
      <CustomerAuthProvider>{children}</CustomerAuthProvider>
    </div>
  );
}