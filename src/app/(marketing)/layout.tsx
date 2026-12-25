import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tenantify | Tạo và quản lý cửa hàng trực tuyến",
  description:
    "Tùy chỉnh giao diện, quản lý cửa hàng và tích hợp thanh toán đơn giản với Tenantify. Khám phá gian hàng demo đang hoạt động.",
};

export default function MarketingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
