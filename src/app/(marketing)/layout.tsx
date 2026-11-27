import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tenantify | Nền tảng bán hàng đa cửa hàng",
  description:
    "Tạo cửa hàng trực tuyến, chỉnh giao diện bằng Puck và quản lý sản phẩm, đơn hàng, thanh toán với Tenantify.",
};

export default function MarketingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
