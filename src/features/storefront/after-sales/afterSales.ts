import type {
  AfterSalesAddressOption,
  AfterSalesBankOption,
  AfterSalesExchangeAttribute,
  AfterSalesExchangeOption,
  AfterSalesOrderItemOption,
  AfterSalesPayloadItem,
  AfterSalesReasonOption,
  AfterSalesRequestRow,
  AfterSalesShippingAddress,
  AfterSalesSubmitPayload,
  AfterSalesType,
} from "@/lib/afterSalesApi";

export type {
  AfterSalesAddressOption,
  AfterSalesBankOption,
  AfterSalesExchangeAttribute,
  AfterSalesExchangeOption,
  AfterSalesOptions,
  AfterSalesOrderItemOption,
  AfterSalesPayloadItem,
  AfterSalesReasonOption,
  AfterSalesShippingAddress,
  AfterSalesSubmitPayload,
  AfterSalesType,
} from "@/lib/afterSalesApi";

export const AFTER_SALES_TYPES: Array<{
  value: AfterSalesType;
  label: string;
}> = [
  { value: "exchange", label: "Đổi hàng" },
  { value: "return_refund", label: "Trả hàng và hoàn tiền" },
  { value: "refund_only", label: "Hoàn tiền không cần trả hàng" },
];

export const AFTER_SALES_TYPE_LABELS: Record<string, string> = {
  exchange: "Đổi hàng",
  return_refund: "Trả hàng và hoàn tiền",
  refund_only: "Hoàn tiền không cần trả hàng",
  // Legacy values kept for rendering older rows.
  return: "Trả hàng và hoàn tiền",
  refund: "Hoàn tiền không cần trả hàng",
};

export const AFTER_SALES_REASON_LABELS: Record<string, string> = {
  size_mismatch: "Không vừa kích thước",
  wrong_item: "Giao sai sản phẩm",
  defective: "Sản phẩm bị lỗi",
  not_as_described: "Không đúng mô tả",
  missing_item: "Giao thiếu hàng",
  other: "Lý do khác",
};

export const afterSalesReasonLabel = (value: unknown): string => {
  const key = String(value ?? "");
  return AFTER_SALES_REASON_LABELS[key] ?? (key || "—");
};

export const AFTER_SALES_REASONS: Record<
  AfterSalesType,
  AfterSalesReasonOption[]
> = {
  exchange: [
    { code: "size_mismatch", label: "Không vừa kích thước" },
    { code: "wrong_item", label: "Giao sai sản phẩm" },
    { code: "defective", label: "Sản phẩm bị lỗi" },
    { code: "other", label: "Lý do khác" },
  ],
  return_refund: [
    { code: "defective", label: "Sản phẩm bị lỗi" },
    { code: "wrong_item", label: "Giao sai sản phẩm" },
    { code: "not_as_described", label: "Không đúng mô tả" },
    { code: "other", label: "Lý do khác" },
  ],
  refund_only: [
    { code: "missing_item", label: "Giao thiếu hàng" },
    { code: "defective", label: "Sản phẩm bị lỗi" },
    { code: "not_as_described", label: "Không đúng mô tả" },
    { code: "other", label: "Lý do khác" },
  ],
};

export const reasonOptionsForType = (
  type: AfterSalesType,
  reasonCodes?: Record<string, string[]> | null,
): AfterSalesReasonOption[] => {
  const fallback = AFTER_SALES_REASONS[type] ?? [];
  const codes = reasonCodes?.[type];
  if (!Array.isArray(codes) || codes.length === 0) return fallback;
  const allowed = codes
    .map((code) => ({
      code,
      label: AFTER_SALES_REASON_LABELS[code] ?? code,
    }))
    .filter((option) => option.code);
  return allowed.length > 0 ? allowed : fallback;
};

export const AFTER_SALES_STATUS_LABELS: Record<string, string> = {
  pending: "Chờ duyệt",
  waiting_customer_ship: "Chờ khách gửi hàng",
  shipping_back: "Đang trả hàng",
  waiting_inspection: "Chờ kiểm hàng",
  waiting_refund: "Chờ hoàn tiền",
  transferring: "Đang chuyển tiền",
  waiting_replacement_ship: "Chờ gửi hàng thay thế",
  replacement_shipping: "Đang giao hàng thay thế",
  completed: "Đã hoàn tất",
  rejected: "Đã từ chối",
  cancelled: "Đã hủy",
  // Legacy aliases.
  approved: "Đã duyệt",
  awaiting_shipment: "Chờ khách gửi hàng",
  returning: "Đang trả hàng",
  return_shipping: "Đang trả hàng",
  awaiting_inspection: "Chờ kiểm hàng",
  awaiting_refund: "Chờ hoàn tiền",
  refunding: "Đang chuyển tiền",
  awaiting_replacement_shipment: "Chờ gửi hàng thay thế",
  awaiting_replacement: "Chờ gửi hàng thay thế",
  canceled: "Đã hủy",
};

export const AFTER_SALES_STATUS_TONES: Record<string, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  waiting_customer_ship: "border-amber-200 bg-amber-50 text-amber-800",
  shipping_back: "border-blue-200 bg-blue-50 text-blue-700",
  waiting_inspection: "border-violet-200 bg-violet-50 text-violet-700",
  waiting_refund: "border-amber-200 bg-amber-50 text-amber-800",
  transferring: "border-blue-200 bg-blue-50 text-blue-700",
  waiting_replacement_ship: "border-amber-200 bg-amber-50 text-amber-800",
  replacement_shipping: "border-blue-200 bg-blue-50 text-blue-700",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-rose-200 bg-rose-50 text-rose-700",
  cancelled:
    "border-tenant-foreground/10 bg-tenant-background text-tenant-foreground/80",
  // Legacy aliases.
  approved: "border-blue-200 bg-blue-50 text-blue-700",
  awaiting_shipment: "border-amber-200 bg-amber-50 text-amber-800",
  returning: "border-blue-200 bg-blue-50 text-blue-700",
  return_shipping: "border-blue-200 bg-blue-50 text-blue-700",
  awaiting_inspection: "border-violet-200 bg-violet-50 text-violet-700",
  awaiting_refund: "border-amber-200 bg-amber-50 text-amber-800",
  refunding: "border-blue-200 bg-blue-50 text-blue-700",
  awaiting_replacement_shipment: "border-amber-200 bg-amber-50 text-amber-800",
  awaiting_replacement: "border-amber-200 bg-amber-50 text-amber-800",
  canceled:
    "border-tenant-foreground/10 bg-tenant-background text-tenant-foreground/80",
};

export const AFTER_SALES_HISTORY_LABELS: Record<string, string> = {
  created: "Tạo yêu cầu",
  approved: "Yêu cầu được duyệt",
  rejected: "Yêu cầu bị từ chối",
  cancelled: "Khách hủy yêu cầu",
  bank_account_updated: "Cập nhật tài khoản nhận tiền",
  return_shipment_updated: "Cập nhật thông tin gửi trả",
  goods_received: "Shop đã nhận hàng",
  waiting_refund: "Chờ chủ shop hoàn tiền",
  refund_started: "Bắt đầu hoàn tiền",
  refund_confirmed: "Đã hoàn tiền",
  refund_failed: "Chuyển tiền thất bại",
  replacement_shipped: "Đã gửi hàng thay thế",
  replacement_delivered: "Giao hàng thay thế thành công",
  completed: "Hoàn tất yêu cầu",
  conversion_proposed: "Đề nghị chuyển sang trả hàng và hoàn tiền",
  inspection_completed: "Kiểm hàng hoàn tất",
  refund_amount_adjusted: "Điều chỉnh số tiền hoàn",
  refund_reconciliation_required: "Cần đối soát chuyển khoản",
  refund_reconciled_failed: "Đối soát: chuyển khoản thất bại",
};

export const normalizeAfterSalesStatus = (value: unknown): string =>
  String(value ?? "").trim().toLowerCase();

export const afterSalesStatusLabel = (value: unknown): string => {
  const key = normalizeAfterSalesStatus(value);
  return AFTER_SALES_STATUS_LABELS[key] ?? (value ? String(value) : "Đang xử lý");
};

export const afterSalesStatusTone = (value: unknown): string =>
  AFTER_SALES_STATUS_TONES[normalizeAfterSalesStatus(value)] ??
  "border-tenant-foreground/10 bg-tenant-background text-tenant-foreground/80";

export const afterSalesTypeLabel = (value: unknown): string =>
  AFTER_SALES_TYPE_LABELS[String(value ?? "").toLowerCase()] ??
  String(value ?? "—");

export const afterSalesTypeHint = (value: unknown): string => {
  const key = String(value ?? "").toLowerCase();
  if (key === "exchange") {
    return "Đổi sang phân loại khác cùng sản phẩm, cùng giá trị.";
  }
  if (key === "return_refund" || key === "return") {
    return "Gửi trả sản phẩm và nhận hoàn tiền.";
  }
  if (key === "refund_only" || key === "refund") {
    return "Hoàn tiền, không cần gửi trả sản phẩm.";
  }
  return "";
};

export const afterSalesEligibilityModeNote = (mode: unknown): string | null =>
  String(mode ?? "").toLowerCase() === "cancelled_refund"
    ? "Đơn hàng đã thanh toán nhưng bị hủy trước khi giao. Bạn có thể gửi yêu cầu hoàn tiền, không cần gửi trả sản phẩm."
    : null;

export const afterSalesNextAction = (request: AfterSalesRequestRow): string => {
  const status = normalizeAfterSalesStatus(request.status);
  const conversionPending = request.conversion?.status === "pending";
  switch (status) {
    case "pending":
      return "Chờ shop duyệt yêu cầu.";
    case "waiting_customer_ship":
      return "Cập nhật đơn vị vận chuyển và mã vận đơn trả hàng.";
    case "shipping_back":
      return "Chờ shop nhận hàng trả về.";
    case "waiting_inspection":
      return "Chờ shop kiểm tra hàng trả.";
    case "waiting_refund":
      return "Chờ chủ shop hoàn tiền.";
    case "transferring":
      return "Chờ chủ shop xác nhận đã chuyển tiền.";
    case "waiting_replacement_ship":
      return conversionPending
        ? "Phản hồi đề nghị chuyển sang trả hàng và hoàn tiền."
        : "Chờ shop gửi hàng thay thế.";
    case "replacement_shipping":
      return "Chờ nhận hàng thay thế.";
    case "completed":
      return "Yêu cầu đã hoàn tất.";
    case "rejected":
      return "Yêu cầu đã bị từ chối.";
    case "cancelled":
    case "canceled":
      return "Yêu cầu đã hủy.";
    case "approved":
      return "Shop đã duyệt, chờ bước xử lý tiếp theo.";
    default:
      return "Theo dõi cập nhật từ shop.";
  }
};

const CANCELLABLE_STATUSES = new Set(["pending", "waiting_customer_ship"]);
const EDIT_BANK_STATUSES = new Set([
  "pending",
  "waiting_customer_ship",
  "shipping_back",
  "waiting_inspection",
  "waiting_refund",
]);
const UPDATE_SHIPMENT_STATUSES = new Set(["waiting_customer_ship"]);

export const isAfterSalesRefundType = (type: unknown): boolean => {
  const key = String(type ?? "").toLowerCase();
  return (
    key === "return_refund" || key === "refund_only" || key === "return" || key === "refund"
  );
};

export const isAfterSalesExchangeType = (type: unknown): boolean =>
  String(type ?? "").toLowerCase() === "exchange";

export const isAfterSalesReturnType = (type: unknown): boolean => {
  const key = String(type ?? "").toLowerCase();
  return key === "return_refund" || key === "return";
};

export const canCancelAfterSalesStatus = (status: unknown): boolean =>
  CANCELLABLE_STATUSES.has(normalizeAfterSalesStatus(status));

export const canEditBankAccountStatus = (status: unknown): boolean =>
  EDIT_BANK_STATUSES.has(normalizeAfterSalesStatus(status));

export const canUpdateShipmentStatus = (status: unknown): boolean =>
  UPDATE_SHIPMENT_STATUSES.has(normalizeAfterSalesStatus(status));

export const EVIDENCE_LIMITS = {
  maxImages: 5,
  maxImageBytes: 5 * 1024 * 1024,
  maxVideos: 1,
  maxVideoBytes: 30 * 1024 * 1024,
} as const;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

export const formatFileSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const validateEvidenceSelection = (
  existingImages: File[],
  existingVideo: File | null,
  nextImages: File[],
  nextVideo: File | null,
): string | null => {
  if (existingImages.length + nextImages.length > EVIDENCE_LIMITS.maxImages) {
    return `Chỉ được tải tối đa ${EVIDENCE_LIMITS.maxImages} hình ảnh.`;
  }
  for (const file of nextImages) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return `Tệp ${file.name} không phải hình ảnh hợp lệ (JPEG, PNG, WEBP hoặc GIF).`;
    }
    if (file.size > EVIDENCE_LIMITS.maxImageBytes) {
      return `Ảnh ${file.name} vượt quá giới hạn ${formatFileSize(
        EVIDENCE_LIMITS.maxImageBytes,
      )}.`;
    }
  }
  const videoCount = (existingVideo ? 1 : 0) + (nextVideo ? 1 : 0);
  if (videoCount > EVIDENCE_LIMITS.maxVideos) {
    return `Chỉ được tải tối đa ${EVIDENCE_LIMITS.maxVideos} video.`;
  }
  if (nextVideo) {
    if (!ALLOWED_VIDEO_TYPES.has(nextVideo.type)) {
      return `Tệp ${nextVideo.name} không phải video hợp lệ (MP4, WEBM hoặc MOV).`;
    }
    if (nextVideo.size > EVIDENCE_LIMITS.maxVideoBytes) {
      return `Video ${nextVideo.name} vượt quá giới hạn ${formatFileSize(
        EVIDENCE_LIMITS.maxVideoBytes,
      )}.`;
    }
  }
  return null;
};

export const FALLBACK_BANKS: AfterSalesBankOption[] = [
  { code: "Vietcombank", name: "Vietcombank" },
  { code: "VietinBank", name: "VietinBank" },
  { code: "BIDV", name: "BIDV" },
  { code: "Agribank", name: "Agribank" },
  { code: "Techcombank", name: "Techcombank" },
  { code: "MB Bank", name: "MB Bank" },
  { code: "ACB", name: "ACB" },
  { code: "VPBank", name: "VPBank" },
  { code: "TPBank", name: "TPBank" },
  { code: "Sacombank", name: "Sacombank" },
  { code: "SHB", name: "SHB" },
  { code: "HDBank", name: "HDBank" },
  { code: "VIB", name: "VIB" },
  { code: "SeABank", name: "SeABank" },
  { code: "Eximbank", name: "Eximbank" },
  { code: "MSB", name: "MSB" },
  { code: "OCB", name: "OCB" },
  { code: "Bac A Bank", name: "Bac A Bank" },
];

export const normalizeExchangeAttributes = (
  option: AfterSalesExchangeOption,
): AfterSalesExchangeAttribute[] => {
  if (Array.isArray(option.attributes)) {
    return option.attributes
      .filter((entry) => entry && typeof entry.name === "string")
      .map((entry) => ({ name: entry.name, value: String(entry.value ?? "") }));
  }
  if (option.attributes && typeof option.attributes === "object") {
    return Object.entries(option.attributes).map(([name, value]) => ({
      name,
      value: String(value ?? ""),
    }));
  }
  return [];
};

export const exchangeOptionLabel = (
  option: AfterSalesExchangeOption,
): string => {
  if (option.label && option.label.trim() !== "") return option.label.trim();
  const attributes = normalizeExchangeAttributes(option);
  if (attributes.length > 0) {
    return attributes.map((entry) => entry.value).join(" – ");
  }
  if (option.sku) return option.sku;
  return `Phân loại #${option.variant_id}`;
};

export const isExchangeOptionAvailable = (
  option: AfterSalesExchangeOption,
): boolean => {
  if (option.available === false) return false;
  if (option.is_current) return false;
  const stock = option.available_quantity;
  if (stock === undefined || stock === null) return true;
  return Number(stock) > 0;
};

export const itemDisplayLabel = (item: {
  product_name?: string | null;
  variant_title?: string | null;
  order_item_id?: number | string;
}): string => {
  const name = item.product_name || `Sản phẩm #${item.order_item_id ?? ""}`;
  return item.variant_title ? `${name} (${item.variant_title})` : name;
};

export const itemReasonLabel = (request: {
  reason_code?: string | null;
  reason_note?: string | null;
  reason?: string | null;
}): string | null => {
  const note = request.reason_note?.trim();
  if (request.reason_code === "other" && note) return note;
  if (request.reason_code) return afterSalesReasonLabel(request.reason_code);
  if (note) return note;
  return request.reason ?? null;
};

export const lineValueForQuantity = (
  item: AfterSalesOrderItemOption,
  quantity: number,
): number => {
  const qty = Math.max(0, Math.floor(Number(quantity) || 0));
  if (qty <= 0) return 0;
  const linePaid = Number(item.line_paid_dong ?? 0);
  const purchased = Number(item.purchased_quantity ?? 0);
  if (linePaid > 0 && purchased > 0) {
    return Math.floor((linePaid * qty) / purchased);
  }
  const total = Number(item.paid_total_dong ?? 0);
  if (total > 0 && purchased > 0) {
    return Math.floor((total * qty) / purchased);
  }
  const unit = Number(item.unit_price_dong ?? 0);
  return Number.isFinite(unit) && unit > 0 ? unit * qty : 0;
};

export const computeSelectedValue = (
  items: AfterSalesOrderItemOption[],
  selection: Record<string, { selected: boolean; quantity: number }>,
): number =>
  items.reduce((sum, item) => {
    const entry = selection[String(item.order_item_id)];
    if (!entry?.selected) return sum;
    return sum + lineValueForQuantity(item, entry.quantity);
  }, 0);

export const buildShippingAddress = (
  address: AfterSalesAddressOption,
): AfterSalesShippingAddress => {
  const result: AfterSalesShippingAddress = {
    street: String(address.street ?? ""),
    city: String(address.city ?? ""),
  };
  if (address.ward) result.ward = String(address.ward);
  if (address.province_code !== undefined && address.province_code !== null) {
    result.province_code = address.province_code;
  }
  if (address.ward_code !== undefined && address.ward_code !== null) {
    result.ward_code = address.ward_code;
  }
  if (address.name) result.name = String(address.name);
  if (address.phone) result.phone = String(address.phone);
  return result;
};

export const buildAfterSalesPayload = (input: {
  type: AfterSalesType;
  reasonCode: string;
  reasonNote: string;
  items: AfterSalesOrderItemOption[];
  selection: Record<string, { selected: boolean; quantity: number }>;
  replacements: Record<string, string>;
  amountMode: "computed" | "custom";
  selectedValueDong: number;
  customAmountDong: number | null;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  shippingAddress: AfterSalesShippingAddress | null;
  confirmed: boolean;
}): AfterSalesSubmitPayload => {
  const payloadItems: AfterSalesPayloadItem[] = [];
  for (const item of input.items) {
    const entry = input.selection[String(item.order_item_id)];
    if (!entry?.selected || entry.quantity <= 0) continue;
    const payloadItem: AfterSalesPayloadItem = {
      order_item_id: item.order_item_id,
      quantity: entry.quantity,
    };
    if (input.type === "exchange") {
      const replacement = input.replacements[String(item.order_item_id)];
      if (replacement) payloadItem.replacement_variant_id = replacement;
    }
    payloadItems.push(payloadItem);
  }
  const payload: AfterSalesSubmitPayload = {
    type: input.type,
    reason_code: input.reasonCode,
    items: payloadItems,
    confirmed_responsibility: true,
  };
  if (input.reasonCode === "other") {
    payload.reason_note = input.reasonNote.trim();
  }
  if (isAfterSalesRefundType(input.type)) {
    payload.amount_mode = input.amountMode;
    if (input.amountMode === "custom") {
      payload.custom_amount_dong = Math.max(
        0,
        Number(input.customAmountDong ?? 0),
      );
    }
    if (input.bankName.trim() && input.bankAccountNumber.trim() && input.bankAccountHolder.trim()) {
      payload.bank_name = input.bankName.trim();
      payload.bank_account_number = input.bankAccountNumber.trim();
      payload.bank_account_holder = input.bankAccountHolder.trim();
    }
  }
  if (input.type === "exchange" && input.shippingAddress) {
    payload.shipping_address = input.shippingAddress;
  }
  return payload;
};

export type AfterSalesValidationInput = {
  type: AfterSalesType;
  reasonCode: string;
  reasonNote: string;
  items: AfterSalesOrderItemOption[];
  selection: Record<string, { selected: boolean; quantity: number }>;
  replacements: Record<string, string>;
  amountMode: "computed" | "custom";
  selectedValueDong: number;
  refundableDong: number;
  customAmountRaw: string;
  customAmountDong: number | null;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  shippingAddress: AfterSalesShippingAddress | null;
  evidenceError: string | null;
  confirmed: boolean;
};

export type AfterSalesValidationResult = {
  valid: boolean;
  errors: Record<string, string>;
};

export const validateAfterSales = (
  input: AfterSalesValidationInput,
): AfterSalesValidationResult => {
  const errors: Record<string, string> = {};
  const selectedItems = input.items.filter((item) => {
    const entry = input.selection[String(item.order_item_id)];
    return entry?.selected;
  });

  if (selectedItems.length === 0) {
    errors.items = "Chọn ít nhất một sản phẩm để xử lý.";
  }
  for (const item of selectedItems) {
    const entry = input.selection[String(item.order_item_id)];
    const max = Math.max(0, Number(item.available_quantity ?? 0));
    const quantity = Number(entry?.quantity ?? 0);
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > max
    ) {
      errors.items = `Số lượng của ${itemDisplayLabel(item)} không hợp lệ.`;
      break;
    }
  }

  if (!input.reasonCode) {
    errors.reason = "Vui lòng chọn lý do.";
  } else if (input.reasonCode === "other" && input.reasonNote.trim() === "") {
    errors.reason = "Vui lòng nhập lý do khác.";
  }

  if (input.type === "exchange") {
    for (const item of selectedItems) {
      const replacement = input.replacements[String(item.order_item_id)];
      if (!replacement) {
        errors.replacements = `Chọn phân loại thay thế cho ${itemDisplayLabel(item)}.`;
        break;
      }
    }
    if (
      !input.shippingAddress ||
      !input.shippingAddress.street?.trim() ||
      !input.shippingAddress.city?.trim()
    ) {
      errors.shippingAddress = "Vui lòng chọn địa chỉ nhận hàng.";
    }
  } else {
    const max = Math.min(
      Math.max(0, input.selectedValueDong),
      Math.max(0, input.refundableDong),
    );
    if (input.amountMode === "custom") {
      if (input.customAmountDong === null || input.customAmountDong <= 0) {
        errors.amount = "Số tiền hoàn phải lớn hơn 0.";
      } else if (input.customAmountDong > max) {
        errors.amount = "Số tiền hoàn vượt quá mức tối đa cho phép.";
      }
    } else if (input.selectedValueDong <= 0) {
      errors.amount = "Giá trị sản phẩm đã chọn chưa hợp lệ.";
    } else if (input.selectedValueDong > max) {
      errors.amount = "Giá trị sản phẩm đã chọn vượt quá mức hoàn tối đa.";
    }
    const hasBankDetails = Boolean(input.bankName.trim() || input.bankAccountNumber.trim() || input.bankAccountHolder.trim());
    if (hasBankDetails && input.bankName.trim() === "") errors.bankName = "Vui lòng chọn ngân hàng.";
    if (hasBankDetails && input.bankAccountNumber.trim() === "") {
      errors.bankAccountNumber = "Vui lòng nhập số tài khoản.";
    } else if (hasBankDetails && !/^\d{4,34}$/.test(input.bankAccountNumber.trim())) {
      errors.bankAccountNumber = "Số tài khoản gồm 4 đến 34 chữ số.";
    }
    if (hasBankDetails && input.bankAccountHolder.trim() === "") {
      errors.bankAccountHolder = "Vui lòng nhập tên chủ tài khoản.";
    }
  }

  if (input.evidenceError) errors.evidence = input.evidenceError;
  if (!input.confirmed) {
    errors.confirmed = "Vui lòng xác nhận thông tin đã cung cấp.";
  }

  return { valid: Object.keys(errors).length === 0, errors };
};
