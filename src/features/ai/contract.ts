import { unwrapData } from "@/lib/apiEnvelope";
import { AiMalformedResponseError, sanitizeAiAnswer } from "@/lib/aiAssistant";
import {
  AI_CORE_SETTING_KEYS,
  AI_LAYOUT_KEYS,
  AI_TOPIC_KEYS,
  type AiChatKind,
  type AiChatProduct,
  type AiChatResponse,
  type AiOverview,
  type AiOverviewItem,
  type AiReportContext,
  type AiReportContextPeriod,
  type AiReportContextTopic,
  type AiSettingKey,
  type AiSettings,
  type AiSettingsResponse,
  type AiTopicKey,
} from "./types";

export const MAX_AI_MESSAGE_LENGTH = 500;

export const AI_SETTING_LABELS: Record<AiSettingKey, string> = {
  storefront: "Trợ lý AI trên storefront",
  merchant: "Trợ lý AI cho merchant",
  products: "Sản phẩm",
  inventory: "Tồn kho",
  orders: "Đơn hàng",
  revenue: "Doanh thu",
  promotions: "Khuyến mãi",
  descriptions: "Mô tả sản phẩm",
  promotion_ideas: "Ý tưởng khuyến mãi",
  layout_create: "Tạo bố cục trang",
  layout_reorder: "Sắp xếp lại bố cục",
  layout_colors: "Phối màu giao diện",
  layout_copy: "Viết nội dung trang",
};

export const AI_SETTING_DESCRIPTIONS: Record<AiSettingKey, string> = {
  storefront: "Hiển thị khung chat tư vấn sản phẩm cho khách trên storefront.",
  merchant: "Cho phép thành viên cửa hàng hỏi trợ lý trong trang quản trị.",
  products: "Tra cứu, so sánh và tư vấn sản phẩm trong danh mục.",
  inventory: "Xem tồn khả dụng, SKU sắp hết hàng và tổng hợp biến động xuất nhập kho.",
  orders: "Tóm tắt đơn, đơn chờ, đối soát mở, COD chờ chuyển về shop và sản phẩm bán chạy khi có quyền sản phẩm.",
  revenue: "Tóm tắt giá trị đơn đặt và tiền thực thu, phân biệt giao dịch thật và sandbox.",
  promotions: "Thông tin mã giảm giá và chương trình đang chạy.",
  descriptions: "Gợi ý và rà soát nội dung mô tả sản phẩm.",
  promotion_ideas: "Đề xuất ý tưởng chương trình khuyến mãi.",
  layout_create:
    "Chat AI tự chọn tạo bố cục trên mọi trang; Áp dụng thử chỉ đổi bản nháp, không xuất bản.",
  layout_reorder: "Đề xuất thứ tự sắp xếp lại các khối đang có.",
  layout_colors: "Đề xuất bảng màu hex cho giao diện trang.",
  layout_copy: "Gợi ý tiêu đề, mô tả và nút kêu gọi hành động cho khối trang.",
};

export const AI_SETTING_GROUPS: Array<{
  key: "channels" | "topics" | "layouts";
  label: string;
  description: string;
  keys: AiSettingKey[];
}> = [
  {
    key: "channels",
    label: "Kênh trợ lý",
    description: "Bật hoặc tắt từng trợ lý AI độc lập cho cửa hàng.",
    keys: ["storefront", "merchant"],
  },
  {
    key: "topics",
    label: "Chủ đề trợ lý",
    description: "Trợ lý chỉ trả lời trong các chủ đề được bật.",
    keys: [...AI_TOPIC_KEYS],
  },
  {
    key: "layouts",
    label: "Trình dựng trang",
    description:
      "Chat AI tự chọn thao tác đang bật trên mọi trang; Áp dụng thử chỉ đổi bản nháp, không tự xuất bản.",
    keys: [...AI_LAYOUT_KEYS],
  },
];

export const STOREFRONT_SUGGESTIONS: readonly string[] = [
  "Tìm sản phẩm dưới 500.000đ",
  "Tìm sản phẩm dưới 1.000.000đ",
  "Tôi muốn so sánh hai sản phẩm",
];

const MERCHANT_SUGGESTIONS: Record<AiTopicKey, { label: string; prompt: string }> = {
  products: {
    label: "Sản phẩm",
    prompt: "Tóm tắt danh mục sản phẩm đang bán.",
  },
  inventory: {
    label: "Tồn kho",
    prompt: "Những SKU nào sắp hết hàng?",
  },
  orders: {
    label: "Đơn hàng",
    prompt: "Tóm tắt đơn hàng hôm nay.",
  },
  revenue: {
    label: "Doanh thu",
    prompt: "So sánh doanh thu 7 ngày gần nhất với 7 ngày trước.",
  },
  promotions: {
    label: "Khuyến mãi",
    prompt: "Các chương trình khuyến mãi nào đang chạy?",
  },
  descriptions: {
    label: "Mô tả sản phẩm",
    prompt: "Tôi muốn viết mô tả sản phẩm.",
  },
  promotion_ideas: {
    label: "Ý tưởng khuyến mãi",
    prompt: "Đề xuất ý tưởng khuyến mãi cho cửa hàng.",
  },
};

export type AiMerchantSuggestion = {
  topic: string;
  label: string;
  prompt: string;
};

/**
 * Chat topics that are usable for the current member after AI data
 * restrictions: descriptions in chat read product rows, so they need the
 * products capability too; promotion ideas read discounts, so they need the
 * promotions capability too.
 */
export const effectiveChatCapabilities = (
  capabilities: readonly string[],
): AiTopicKey[] => {
  const allowed = new Set(capabilities);
  return AI_TOPIC_KEYS.filter((key) => {
    if (key === "descriptions") {
      return allowed.has("products") && allowed.has("descriptions");
    }
    if (key === "promotion_ideas") {
      return allowed.has("promotions") && allowed.has("promotion_ideas");
    }
    return allowed.has(key);
  });
};

export const buildMerchantSuggestions = (
  capabilities: readonly string[],
): AiMerchantSuggestion[] =>
  [
    ...effectiveChatCapabilities(capabilities).map((key) => ({
      topic: key,
      ...MERCHANT_SUGGESTIONS[key],
    })),
    ...[
      { topic: "top_products", label: "Bán chạy", prompt: "Sản phẩm nào bán chạy trong 7 ngày gần nhất?", required: ["products", "orders"] },
      { topic: "inventory_movements", label: "Xuất nhập kho", prompt: "Tổng hợp xuất nhập kho 7 ngày gần nhất.", required: ["inventory"] },
      { topic: "reconciliations", label: "Đối soát", prompt: "Có bao nhiêu giao dịch cần đối soát?", required: ["orders"] },
      { topic: "cod_pending", label: "COD chờ nhận", prompt: "COD nào đã thu nhưng chưa chuyển về shop?", required: ["orders"] },
      { topic: "receipts", label: "Tiền thực thu", prompt: "Tiền thực thu hôm nay là bao nhiêu?", required: ["revenue"] },
      { topic: "open_orders", label: "Đơn chờ xử lý", prompt: "Có bao nhiêu đơn chờ xử lý?", required: ["orders"] },
    ].filter((item) => item.required.every((key) => capabilities.includes(key))).map(({ topic, label, prompt }) => ({ topic, label, prompt })),
  ];

export const capabilityLabel = (key: string): string =>
  Object.prototype.hasOwnProperty.call(AI_SETTING_LABELS, key)
    ? AI_SETTING_LABELS[key as AiSettingKey]
    : key;

export type AiAdminTopicLink = {
  href: string;
  label: string;
  permission: string;
};

const TOPIC_ADMIN_LINKS = new Map<string, readonly AiAdminTopicLink[]>([
  ["overview", [{ href: "/admin", label: "Xem tổng quan cửa hàng", permission: "dashboard.view" }]],
  ["open_orders", [{ href: "/admin/orders?status=open", label: "Xem đơn chờ", permission: "orders.view" }]],
  ["low_stock", [{ href: "/admin/inventory?low_stock=1", label: "Xem tồn kho thấp", permission: "inventory.view" }]],
  ["inventory_movements", [{ href: "/admin/inventory", label: "Xem lịch sử kho", permission: "inventory.view" }]],
  ["reconciliations", [{ href: "/admin/payments/reconciliations?status=open", label: "Xem đối soát", permission: "orders.view" }]],
  ["cod_pending", [{ href: "/admin/orders?cod_pending_remittance=1", label: "Xem đơn COD", permission: "orders.view" }]],
  ["receipts", [{ href: "/admin", label: "Xem tổng quan tài chính", permission: "dashboard.view" }]],
  ["top_products", [{ href: "/admin/products", label: "Xem sản phẩm", permission: "products.view" }]],
  [
    "products",
    [{ href: "/admin/products", label: "Quản lý sản phẩm", permission: "products.view" }],
  ],
  [
    "descriptions",
    [{ href: "/admin/products", label: "Quản lý sản phẩm", permission: "products.view" }],
  ],
  ["inventory", [{ href: "/admin/inventory", label: "Tồn kho", permission: "inventory.view" }]],
  ["orders", [{ href: "/admin/orders", label: "Đơn hàng", permission: "orders.view" }]],
  ["revenue", [{ href: "/admin", label: "Tổng quan doanh thu", permission: "dashboard.view" }]],
  [
    "promotions",
    [{ href: "/admin/discounts", label: "Khuyến mãi", permission: "discounts.manage" }],
  ],
  [
    "promotion_ideas",
    [{ href: "/admin/discounts", label: "Khuyến mãi", permission: "discounts.manage" }],
  ],
  [
    "storefront",
    [
      {
        href: "/admin/online-store",
        label: "Cửa hàng trực tuyến",
        permission: "storefront.view",
      },
    ],
  ],
  ["merchant", [{ href: "/admin", label: "Tổng quan cửa hàng", permission: "dashboard.view" }]],
]);

export const adminTopicLinks = (
  topic: string | null | undefined,
  can: (permission: string) => boolean,
): AiAdminTopicLink[] => {
  if (!topic) return [];
  const links = TOPIC_ADMIN_LINKS.get(topic);
  if (!links) return [];
  return links.filter((link) => can(link.permission)).map((link) => ({ ...link }));
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const AI_CHAT_KINDS: readonly AiChatKind[] = ["answer", "refusal", "empty"];

const isAiChatKind = (value: unknown): value is AiChatKind =>
  typeof value === "string" && AI_CHAT_KINDS.includes(value as AiChatKind);

const AI_REPORT_CONTEXT_TOPICS: readonly AiReportContextTopic[] = ["orders", "revenue"];
const AI_REPORT_CONTEXT_LEGACY_PERIODS: readonly string[] = [
  "today",
  "week",
  "month",
  "7d",
  "30d",
];
const AI_REPORT_CONTEXT_KEYS = new Set(["topic", "period", "as_of"]);

const isValidCalendarYear = (year: number): boolean => year >= 1900 && year <= 2100;

const isValidIsoDateParts = (year: number, month: number, day: number): boolean => {
  if (!isValidCalendarYear(year) || month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
};

const isValidIsoDateString = (value: string): boolean => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  return isValidIsoDateParts(Number(match[1]), Number(match[2]), Number(match[3]));
};

export const isValidAiReportContextPeriod = (
  value: unknown,
): value is AiReportContextPeriod => {
  if (typeof value !== "string") return false;
  if (AI_REPORT_CONTEXT_LEGACY_PERIODS.includes(value)) return true;

  const day = /^day:(\d{4}-\d{2}-\d{2})$/.exec(value);
  if (day) return isValidIsoDateString(day[1]);

  const month = /^month:(\d{4})-(\d{2})$/.exec(value);
  if (month) {
    const monthNumber = Number(month[2]);
    return isValidCalendarYear(Number(month[1])) && monthNumber >= 1 && monthNumber <= 12;
  }

  const quarter = /^quarter:(\d{4})-Q([1-4])$/.exec(value);
  if (quarter) return isValidCalendarYear(Number(quarter[1]));

  const year = /^year:(\d{4})$/.exec(value);
  if (year) return isValidCalendarYear(Number(year[1]));

  const range = /^range:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/.exec(value);
  if (range) {
    return (
      isValidIsoDateString(range[1]) &&
      isValidIsoDateString(range[2]) &&
      range[1] <= range[2]
    );
  }

  return false;
};

export const isAiReportContextTopic = (value: unknown): value is AiReportContextTopic =>
  typeof value === "string" && AI_REPORT_CONTEXT_TOPICS.includes(value as AiReportContextTopic);

/**
 * Parse optional merchant report metadata from a successful chat response.
 * Rejects unknown keys, unsupported topics/periods and non-integer Unix
 * timestamps so malformed metadata is ignored without poisoning the session.
 */
export const parseAiReportContext = (value: unknown): AiReportContext | null => {
  if (!isRecord(value)) return null;
  const keys = Object.keys(value);
  if (keys.length !== AI_REPORT_CONTEXT_KEYS.size) return null;
  if (!keys.every((key) => AI_REPORT_CONTEXT_KEYS.has(key))) return null;

  const { topic, period, as_of } = value;
  if (!isAiReportContextTopic(topic)) {
    return null;
  }
  if (!isValidAiReportContextPeriod(period)) {
    return null;
  }
  if (typeof as_of !== "number" || !Number.isSafeInteger(as_of) || as_of <= 0) {
    return null;
  }

  return {
    topic: topic as AiReportContextTopic,
    period: period as AiReportContextPeriod,
    as_of,
  };
};

export const normalizeAiImageUrl = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) {
    return trimmed.startsWith("//") ? null : trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? trimmed : null;
  } catch {
    return null;
  }
};

export const parseStorefrontStatus = (payload: unknown): boolean => {
  const data = unwrapData<unknown>(payload);
  return isRecord(data) && data.enabled === true;
};

export const parseAiSettings = (payload: unknown): AiSettingsResponse | null => {
  const data = unwrapData<unknown>(payload);
  if (!isRecord(data)) return null;
  if (typeof data.owner !== "boolean" || typeof data.configured !== "boolean") return null;
  if (!isRecord(data.settings)) return null;

  const settings = {} as AiSettings;
  for (const key of AI_CORE_SETTING_KEYS) {
    const value = data.settings[key];
    if (typeof value !== "boolean") return null;
    settings[key] = value;
  }
  for (const key of AI_LAYOUT_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(data.settings, key)) continue;
    const value = data.settings[key];
    if (typeof value !== "boolean") return null;
    settings[key] = value;
  }

  if (
    !Array.isArray(data.capabilities) ||
    !data.capabilities.every((capability): capability is string => typeof capability === "string")
  ) {
    return null;
  }

  const capabilities = Array.from(
    new Set(data.capabilities.map((capability) => capability.trim()).filter(Boolean)),
  );

  return {
    owner: data.owner,
    configured: data.configured,
    settings,
    capabilities,
  };
};

export function parseAiOverview(payload: unknown): AiOverview {
  const value = unwrapData<unknown>(payload);
  if (!isRecord(value) || typeof value.generated_at !== "string" || !Number.isFinite(Date.parse(value.generated_at)) ||
      typeof value.period_label !== "string" || !Array.isArray(value.items)) {
    throw new Error("Invalid AI overview response");
  }
  const items: AiOverviewItem[] = [];
  for (const item of value.items) {
    if (!isRecord(item) || typeof item.key !== "string" || typeof item.label !== "string" ||
        typeof item.value !== "string" || typeof item.detail !== "string") {
      throw new Error("Invalid AI overview item");
    }
    items.push({ key: item.key, label: item.label, value: item.value, detail: item.detail });
  }
  return { generated_at: value.generated_at, period_label: value.period_label, items };
}

export const parseAiChatResponse = (payload: unknown): AiChatResponse | null => {
  const data = unwrapData<unknown>(payload);
  if (!isRecord(data)) return null;
  if (!isAiChatKind(data.kind) || typeof data.answer !== "string") return null;

  const products: AiChatProduct[] = [];
  if (Array.isArray(data.products)) {
    for (const item of data.products) {
      if (!isRecord(item)) continue;
      if (
        typeof item.id !== "number" ||
        !Number.isFinite(item.id) ||
        typeof item.slug !== "string" ||
        typeof item.name !== "string" ||
        typeof item.price !== "number" ||
        !Number.isFinite(item.price)
      ) {
        continue;
      }

      products.push({
        id: item.id,
        slug: item.slug,
        name: item.name,
        price: item.price,
        image_url: normalizeAiImageUrl(item.image_url),
      });
    }
  }

  const reportContext = parseAiReportContext(data.report_context);
  const contextToken = typeof data.context_token === "string" && data.context_token.length > 0 && data.context_token.length <= 4096
    ? data.context_token
    : null;

  return {
    kind: data.kind,
    answer: sanitizeAiAnswer(data.answer),
    products,
    topic: typeof data.topic === "string" && data.topic.trim() ? data.topic.trim() : null,
    ...(reportContext ? { report_context: reportContext } : {}),
    ...(Object.prototype.hasOwnProperty.call(data, "context_token") ? { context_token: contextToken } : {}),
  };
};

export const buildAiSettingsPayload = (settings: AiSettings): AiSettings => {
  const payload = {} as AiSettings;
  for (const key of AI_CORE_SETTING_KEYS) {
    payload[key] = settings[key] === true;
  }
  for (const key of AI_LAYOUT_KEYS) {
    if (
      Object.prototype.hasOwnProperty.call(settings, key) &&
      typeof settings[key] === "boolean"
    ) {
      payload[key] = settings[key];
    }
  }
  return payload;
};

export const aiProductHref = (product: Pick<AiChatProduct, "id" | "slug">): string =>
  `/products/${product.slug || product.id}`;

export type AiErrorScope = "storefront" | "merchant" | "settings";

export const AI_MALFORMED_RESPONSE_MESSAGE =
  "Phản hồi từ trợ lý AI không hợp lệ. Vui lòng thử lại.";

const readErrorStatus = (error: unknown): number | null => {
  if (!isRecord(error)) return null;
  const response = error.response;
  if (!isRecord(response)) return null;
  if (typeof response.status !== "number" || response.status <= 0) return null;
  return response.status;
};

const readErrorData = (error: unknown): unknown => {
  if (!isRecord(error)) return null;
  const response = error.response;
  return isRecord(response) ? response.data : null;
};

const readErrorField = (error: unknown, field: "code" | "message" | "name"): string => {
  if (error instanceof Error) {
    const value = (error as Error & { code?: unknown })[field];
    if (typeof value === "string") return value;
    if (field === "name" || field === "message") return error[field];
  }
  if (!isRecord(error)) return "";
  const value = error[field];
  return typeof value === "string" ? value : "";
};

export const isAiAuthError = (error: unknown): boolean => {
  const status = readErrorStatus(error);
  return status === 401 || status === 403;
};

const isMalformedResponseError = (error: unknown): boolean =>
  error instanceof AiMalformedResponseError ||
  readErrorField(error, "name") === "AiMalformedResponseError";

const isTimeoutError = (error: unknown, status: number | null): boolean => {
  if (status === 408 || status === 504) return true;
  const code = readErrorField(error, "code").toUpperCase();
  if (code === "ECONNABORTED" || code === "ETIMEDOUT") return true;
  if (readErrorField(error, "name") === "TimeoutError") return true;
  return /timeout|timed out|time limit|hết thời gian chờ/i.test(readErrorField(error, "message"));
};

const readServerValidationMessage = (data: unknown): string | null => {
  if (!isRecord(data)) return null;
  if (isRecord(data.errors)) {
    for (const value of Object.values(data.errors)) {
      if (Array.isArray(value)) {
        const firstString = value.find(
          (entry): entry is string => typeof entry === "string" && entry.trim().length > 0,
        );
        if (firstString) return firstString.trim();
      } else if (typeof value === "string" && value.trim()) {
        return value.trim();
      }
    }
  }
  if (typeof data.message === "string" && data.message.trim()) return data.message.trim();
  return null;
};

const VIETNAMESE_DIACRITIC_PATTERN =
  /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

const readVietnameseServerMessage = (data: unknown): string | null => {
  const message = readServerValidationMessage(data);
  return message && VIETNAMESE_DIACRITIC_PATTERN.test(message) ? message : null;
};

export const describeAiError = (error: unknown, scope: AiErrorScope): string => {
  if (isMalformedResponseError(error)) {
    return AI_MALFORMED_RESPONSE_MESSAGE;
  }

  const status = readErrorStatus(error);

  if (isTimeoutError(error, status)) {
    return "Trợ lý AI phản hồi quá lâu (hết thời gian chờ). Vui lòng thử lại.";
  }
  if (status === null) {
    return "Không thể kết nối tới trợ lý AI. Vui lòng kiểm tra kết nối mạng và thử lại.";
  }
  if (status === 429) {
    return "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.";
  }
  if (status === 401) {
    return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  }
  if (status === 403) {
    if (scope === "settings") {
      return "Chỉ chủ cửa hàng mới có thể thay đổi cài đặt AI.";
    }
    return (
      readVietnameseServerMessage(readErrorData(error)) ||
      "Bạn không có quyền sử dụng trợ lý AI."
    );
  }
  if (status === 422) {
    return (
      readServerValidationMessage(readErrorData(error)) ||
      "Nội dung không hợp lệ. Vui lòng kiểm tra lại."
    );
  }
  if (status === 503) {
    return "Trợ lý AI chưa được cấu hình hoặc tạm thời không khả dụng. Vui lòng thử lại sau.";
  }
  if (status >= 500) {
    return `Máy chủ trợ lý AI đang gặp lỗi (mã ${status}). Vui lòng thử lại sau.`;
  }

  return `Không thể xử lý yêu cầu tới trợ lý AI (mã ${status}). Vui lòng thử lại.`;
};
