import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "StoreFront - Build Your Dream Store",
  description: "Multitenant e-commerce platform",
};

export default function MarketingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
