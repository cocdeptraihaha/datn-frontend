import {
  Blocks,
  Boxes,
  CreditCard,
  FolderTree,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Palette,
  Package,
  Receipt,
  ShoppingBag,
  Sliders,
  Star,
  Store,
  Tag,
  TriangleAlert,
  Undo2,
  UserRound,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export type AdminNavItem = {
  name: string;
  href: string;
  icon: LucideIcon;
  permission: string;
  description: string;
  ownerOnly?: boolean;
  ownerOfAnyStore?: boolean;
  public?: boolean;
  exact?: boolean;
};

export type AdminNavGroup = {
  label: string;
  items: AdminNavItem[];
};

export const adminNavGroups: AdminNavGroup[] = [
  {
    label: "Tổng quan",
    items: [
      {
        name: "Tổng quan",
        href: "/admin",
        icon: LayoutDashboard,
        permission: "dashboard.view",
        description: "Doanh thu, đơn hàng và hoạt động cửa hàng",
        exact: true,
      },
    ],
  },
  {
    label: "Bán hàng",
    items: [
      {
        name: "Đơn hàng",
        href: "/admin/orders",
        icon: ShoppingBag,
        permission: "orders.view",
        description: "Theo dõi và xử lý đơn hàng",
      },
      {
        name: "Đổi trả / Hoàn tiền",
        href: "/admin/after-sales",
        icon: Undo2,
        permission: "returns.view",
        description: "Xử lý yêu cầu đổi hàng, trả hàng và hoàn tiền",
      },
      {
        name: "Đối soát thanh toán",
        href: "/admin/payments/reconciliations",
        icon: TriangleAlert,
        permission: "orders.view",
        description: "Giao dịch trùng, muộn, lệch tiền hoặc sai tài khoản",
      },
      {
        name: "Khách hàng",
        href: "/admin/customers",
        icon: UserRound,
        permission: "customers.view",
        description: "Khách đã mua, chi tiêu và lịch sử đơn",
      },
      {
        name: "Đánh giá",
        href: "/admin/reviews",
        icon: Star,
        permission: "reviews.view",
        description: "Duyệt đánh giá và hình ảnh khách gửi",
      },
      {
        name: "Khuyến mãi",
        href: "/admin/discounts",
        icon: Tag,
        permission: "discounts.manage",
        description: "Mã giảm giá và chương trình khuyến mãi",
      },
    ],
  },
  {
    label: "Danh mục",
    items: [
      {
        name: "Sản phẩm & Biến thể",
        href: "/admin/products",
        icon: Package,
        permission: "products.view",
        description: "Quản lý sản phẩm, SKU và hình ảnh",
      },
      {
        name: "Danh mục",
        href: "/admin/categories",
        icon: FolderTree,
        permission: "categories.view",
        description: "Cây danh mục sản phẩm",
      },
      {
        name: "Mẫu thông số sản phẩm",
        href: "/admin/attributes",
        icon: Blocks,
        permission: "products.view",
        description: "Khóa thông số sản phẩm có thể tái sử dụng",
      },
      {
        name: "Thuộc tính biến thể",
        href: "/admin/variant-attributes",
        icon: Sliders,
        permission: "attributes.view",
        description: "Thuộc tính dùng cho SKU biến thể",
      },
      {
        name: "Thư viện Media",
        href: "/admin/media",
        icon: ImageIcon,
        permission: "media.view",
        description: "Hình ảnh và tệp của cửa hàng",
      },
    ],
  },
  {
    label: "Vận hành",
    items: [
      {
        name: "Tồn kho",
        href: "/admin/inventory",
        icon: Boxes,
        permission: "inventory.view",
        description: "Tồn kho theo kho và SKU",
      },
      {
        name: "Kho hàng",
        href: "/admin/locations",
        icon: Warehouse,
        permission: "locations.view",
        description: "Chi nhánh và địa điểm kho",
      },
    ],
  },
  {
    label: "Cửa hàng",
    items: [
      {
        name: "Quản lý cửa hàng",
        href: "/admin/stores",
        icon: Store,
        permission: "dashboard.view",
        ownerOfAnyStore: true,
        description: "Đổi tên, logo và quản lý cửa hàng bạn sở hữu",
      },
      {
        name: "Cửa hàng trực tuyến",
        href: "/admin/online-store",
        icon: Globe,
        permission: "storefront.view",
        description: "Cấu hình storefront",
        exact: true,
      },
      {
        name: "Thiết kế trang",
        href: "/admin/online-store/pages",
        icon: Palette,
        permission: "site_pages.manage",
        description: "Trình dựng trang Puck",
      },
    ],
  },
  {
    label: "Trợ lý AI",
    items: [
      {
        name: "Cài đặt AI",
        href: "/admin/ai/settings",
        icon: Sliders,
        permission: "",
        public: true,
        description: "Bật tắt trợ lý AI và phạm vi chủ đề theo cửa hàng",
      },
    ],
  },
  {
    label: "Hỗ trợ",
    items: [
      {
        name: "Yêu cầu hỗ trợ",
        href: "/admin/support-tickets",
        icon: LifeBuoy,
        permission: "orders.view",
        description: "Gửi và theo dõi ticket tới đội ngũ nền tảng",
      },
      {
        name: "Thông báo nền tảng",
        href: "/admin/announcements",
        icon: Megaphone,
        permission: "",
        public: true,
        description: "Thông báo đã phát từ Super Admin",
      },
    ],
  },
  {
    label: "Hệ thống",
    items: [
      {
        name: "Gói cước & thanh toán",
        href: "/admin/subscription",
        icon: Receipt,
        permission: "dashboard.view",
        ownerOnly: true,
        description: "Gói hiệu lực, hóa đơn sandbox và đối soát của cửa hàng",
      },
      {
        name: "Thanh toán",
        href: "/admin/payments",
        icon: CreditCard,
        permission: "payments.manage",
        ownerOnly: true,
        description: "Quản lý liên kết ngân hàng sandbox",
      },
      {
        name: "Nhân viên",
        href: "/admin/staff",
        icon: Users,
        permission: "staff.manage",
        description: "Thành viên và phân quyền",
      },
    ],
  },
];

export const adminNavItems: AdminNavItem[] = adminNavGroups.flatMap(
  (group) => group.items,
);

export type AdminNavAccess = {
  role: string | null;
  loading: boolean;
  ownsAnyStore: boolean;
  can: (permission: string) => boolean;
};

export const canShowAdminNavItem = (
  item: AdminNavItem,
  access: AdminNavAccess,
): boolean => {
  if (item.public) return true;
  if (item.ownerOfAnyStore) return !access.loading && access.ownsAnyStore;
  if (item.ownerOnly && (access.loading || access.role !== "owner")) return false;
  return access.loading || access.can(item.permission);
};

export const canShowAdminNavSearchItem = (
  item: AdminNavItem,
  access: AdminNavAccess,
): boolean => {
  if (item.ownerOfAnyStore) return !access.loading && access.ownsAnyStore;
  if (item.ownerOnly && (access.loading || access.role !== "owner")) return false;
  return access.loading || access.can(item.permission);
};

export const isAdminNavActive = (item: AdminNavItem, pathname: string) => {
  if (item.exact) return pathname === item.href;
  if (pathname === item.href) return true;
  return pathname.startsWith(`${item.href}/`);
};
