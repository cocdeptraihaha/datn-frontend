/**
 * Nhóm quyền nhân viên — khớp với `config/tenant_permissions.php` ở backend.
 *
 * Mỗi nhóm là một tập permission cụ thể trong allowlist `staff`. UI hiển thị
 * đúng hành động tiếng Việt để owner/admin biết mình đang giao gì.
 */

export type StaffGroupKey = "orders" | "catalog" | "inventory" | "crm" | "design";

export type StaffPermissionGroup = {
  key: StaffGroupKey;
  label: string;
  summary: string;
  actions: string[];
  permissions: string[];
};

export const STAFF_PERMISSION_GROUPS: StaffPermissionGroup[] = [
  {
    key: "orders",
    label: "Đơn hàng & xử lý giao hàng",
    summary: "Theo dõi đơn và cập nhật trạng thái giao hàng.",
    actions: [
      "Xem danh sách và chi tiết đơn hàng",
      "Cập nhật trạng thái đơn hàng",
      "Xem danh sách giao hàng",
      "Cập nhật trạng thái giao hàng",
    ],
    permissions: [
      "orders.view",
      "orders.update_status",
      "fulfillments.view",
      "fulfillments.update_status",
    ],
  },
  {
    key: "catalog",
    label: "Sản phẩm, danh mục & media",
    summary: "Quản lý nội dung bán hàng và tệp hình ảnh.",
    actions: [
      "Xem sản phẩm và biến thể",
      "Tạo sản phẩm mới",
      "Sửa sản phẩm và biến thể",
      "Xem danh mục sản phẩm",
      "Xem thuộc tính EAV",
      "Xem thư viện media",
      "Tải lên và sửa media",
    ],
    permissions: [
      "products.view",
      "products.create",
      "products.update",
      "categories.view",
      "attributes.view",
      "media.view",
      "media.upload",
    ],
  },
  {
    key: "inventory",
    label: "Tồn kho & kho hàng",
    summary: "Xem tồn kho, điều chỉnh số lượng và quản lý kho.",
    actions: [
      "Xem tồn kho theo kho và SKU",
      "Điều chỉnh tồn kho",
      "Xem danh sách kho hàng",
    ],
    permissions: ["inventory.view", "inventory.adjust", "locations.view"],
  },
  {
    key: "crm",
    label: "Khách hàng & đánh giá (chỉ xem)",
    summary: "Xem hồ sơ khách và duyệt nội dung khách gửi.",
    actions: ["Xem khách hàng và lịch sử mua", "Xem đánh giá của khách"],
    permissions: ["customers.view", "reviews.view"],
  },
  {
    key: "design",
    label: "Thiết kế cửa hàng",
    summary: "Dựng và xuất bản trang bằng trình Puck.",
    actions: ["Quản lý và xuất bản trang cửa hàng"],
    permissions: ["site_pages.manage"],
  },
];

export const ALL_STAFF_PERMISSIONS: string[] = STAFF_PERMISSION_GROUPS.flatMap(
  (group) => group.permissions,
);

/** Suy ra các nhóm đang được cấp từ tập permission tường minh. */
export const groupsForPermissions = (
  permissions: string[] | null | undefined,
): StaffGroupKey[] => {
  if (!permissions || permissions.length === 0) return [];

  const granted = new Set(permissions);

  return STAFF_PERMISSION_GROUPS.filter((group) =>
    group.permissions.some((permission) => granted.has(permission)),
  ).map((group) => group.key);
};

/** Nhãn tiếng Việt của các nhóm đang được cấp. */
export const groupLabelsFor = (permissions: string[] | null | undefined): string[] =>
  groupsForPermissions(permissions).map(
    (key) => STAFF_PERMISSION_GROUPS.find((group) => group.key === key)?.label ?? key,
  );

export const groupLabel = (key: string): string =>
  STAFF_PERMISSION_GROUPS.find((group) => group.key === key)?.label ?? key;
