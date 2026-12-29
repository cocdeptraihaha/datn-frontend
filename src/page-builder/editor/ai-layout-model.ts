import type { AiLayoutKey } from "@/lib/aiAssistant";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { parseLayoutSlug } from "@/page-builder/layout-slugs";
import { puckConfig } from "@/page-builder/config/puck.config";
import {
  SITE_PAGE_COMPONENT_TYPES,
  SITE_PAGE_GRID_SLOT_NAMES,
  SITE_PAGE_MAX_BLOCKS,
  SITE_PAGE_MAX_DEPTH,
  validateSitePageDraftData,
} from "@/page-builder/site-page-schema";
import type { GridPreset, MediaValue, SitePageData } from "@/page-builder/types";

export const AI_LAYOUT_MAX_PROMPT = 2000;
export const AI_LAYOUT_MAX_BLOCKS = SITE_PAGE_MAX_BLOCKS;
export const AI_LAYOUT_MAX_ID = 150;
export const AI_LAYOUT_MAX_TITLE = 255;
export const AI_LAYOUT_MAX_SUBTITLE = 1000;
export const AI_LAYOUT_MAX_RICH_TEXT_BODY = 3000;
export const AI_LAYOUT_MAX_CTA = 255;
export const AI_LAYOUT_MAX_STYLE = 50;
export const AI_LAYOUT_MAX_SLOT = 50;
export const AI_LAYOUT_MAX_MEDIA_IDS = 20;
export const AI_LAYOUT_MAX_ITEMS = 24;
export const AI_LAYOUT_MAX_CATEGORY_SLUG = 150;

export type AiLayoutAction = "create" | "reorder" | "colors" | "copy";

export const AI_LAYOUT_ACTION_VALUES: readonly AiLayoutAction[] = [
  "create",
  "reorder",
  "colors",
  "copy",
];

export type AiLayoutRequestAction = AiLayoutAction | "auto";

export type AiLayoutPage = "home" | "product" | "collection" | "custom";

export const AI_LAYOUT_PAGE_VALUES: readonly AiLayoutPage[] = [
  "home",
  "product",
  "collection",
  "custom",
];

/**
 * Resolves the fixed contract page enum. Layout slugs for product/category
 * variants must never leak their numeric suffix into the AI payload.
 */
export const resolveAiLayoutPage = (
  slug: string,
  pageType?: string | null,
): AiLayoutPage => {
  const normalizedSlug = typeof slug === "string" ? slug.trim() : "";
  const normalizedType = typeof pageType === "string" ? pageType.trim() : "";

  if (normalizedSlug === "home" || normalizedType === "home") {
    return "home";
  }

  const layoutInfo = parseLayoutSlug(normalizedSlug);
  if (layoutInfo?.pageType === "product" || normalizedType === "product") {
    return "product";
  }
  if (layoutInfo?.pageType === "collection" || normalizedType === "collection") {
    return "collection";
  }

  return "custom";
};

/**
 * Layout capabilities are scoped to the edited page. The published Home
 * palette is global, so colors must never create an inert per-page override.
 * Merchant channel, site_pages.manage and effective layout switches remain
 * enforced by the backend.
 */
export const aiLayoutActionsForPage = (page: AiLayoutPage): AiLayoutAction[] => {
  return AI_LAYOUT_ACTION_VALUES.filter((action) => action !== "colors" || page === "home");
};

export const isAiLayoutActionAllowedForPage = (
  page: AiLayoutPage,
  action: AiLayoutAction,
): boolean => aiLayoutActionsForPage(page).includes(action);

export type AiLayoutActionDefinition = {
  value: AiLayoutAction;
  label: string;
  description: string;
  placeholder: string;
};

export const AI_LAYOUT_ACTIONS: readonly AiLayoutActionDefinition[] = [
  {
    value: "create",
    label: "Tạo bố cục",
    description: "Tạo bố cục hoặc thêm khối văn bản có tiêu đề, hero, danh mục, sản phẩm, thư viện ảnh, lưới cột và banner.",
    placeholder: "Ví dụ: Tạo trang chủ cho cửa hàng đồ gia dụng, mở đầu bằng hero giới thiệu bộ sưu tập mới.",
  },
  {
    value: "reorder",
    label: "Sắp xếp lại",
    description: "Sắp xếp các khối hiện có và khối cùng cột trong lưới, giữ nguyên nội dung, cha, cột và liên kết.",
    placeholder: "Ví dụ: Đưa khối quan trọng lên đầu trang, sắp xếp lại các khối còn lại.",
  },
  {
    value: "colors",
    label: "Gợi ý bảng màu",
    description: "Đề xuất màu chính, màu nền và màu chữ dùng chung tại trang chủ.",
    placeholder: "Ví dụ: Bảng màu xanh lá dịu, nền kem sáng và chữ xanh đậm cho cửa hàng thực phẩm hữu cơ.",
  },
  {
    value: "copy",
    label: "Tối ưu nội dung chữ",
    description: "Gợi ý tiêu đề, nội dung văn bản, mô tả và nhãn nút cho khối hiện có, giữ nguyên bố cục, định dạng và liên kết.",
    placeholder: "Ví dụ: Viết lại tiêu đề và mô tả ngắn gọn, ấm áp hơn cho các khối hiện có.",
  },
];

export const AI_LAYOUT_ACTION_SETTING_KEY: Record<AiLayoutAction, AiLayoutKey> = {
  create: "layout_create",
  reorder: "layout_reorder",
  colors: "layout_colors",
  copy: "layout_copy",
};

export const AI_LAYOUT_CREATE_TYPES = [
  "HeroSection",
  "CategoryGrid",
  "ProductGrid",
  "PromoBanner",
  "SplitHeroSection",
  "CategoryShowcase",
  "ImageGallery",
  "GridSection",
  "RichTextSection",
] as const;

export type AiLayoutCreateType = (typeof AI_LAYOUT_CREATE_TYPES)[number];

/** Block types the assistant may place inside GridSection columns; grids never nest. */
export const AI_LAYOUT_GRID_LEAF_TYPES = [
  "HeroSection",
  "CategoryGrid",
  "ProductGrid",
  "PromoBanner",
  "SplitHeroSection",
  "CategoryShowcase",
  "ImageGallery",
  "RichTextSection",
] as const;

/** Existing equal-width presets reused so AI grids never need custom spans. */
const AI_LAYOUT_GRID_PRESET_BY_COLUMN_COUNT: Record<number, GridPreset> = {
  1: "one",
  2: "halves",
  3: "thirds",
  4: "quarters",
};

/** Section types allowed to carry a category_slug at the section level. */
const AI_LAYOUT_CATEGORY_SLUG_TYPES = new Set([
  "HeroSection",
  "PromoBanner",
  "SplitHeroSection",
  "ProductGrid",
]);

const CREATE_TYPE_SLUG: Record<AiLayoutCreateType, string> = {
  HeroSection: "hero",
  CategoryGrid: "category-grid",
  ProductGrid: "product-grid",
  PromoBanner: "promo-banner",
  SplitHeroSection: "split-hero",
  CategoryShowcase: "category-showcase",
  ImageGallery: "image-gallery",
  GridSection: "grid",
  RichTextSection: "text",
};

export const AI_LAYOUT_BLOCK_LABELS: Record<string, string> = {
  HeroSection: "Hero",
  CategoryGrid: "Lưới danh mục",
  ProductGrid: "Lưới sản phẩm",
  PromoBanner: "Banner hành động",
  SplitHeroSection: "Hero ảnh lớn",
  CategoryShowcase: "Danh mục chọn tay",
  GridSection: "Lưới bố cục",
  RichTextSection: "Văn bản",
  ImageSection: "Ảnh",
  ImageGallery: "Thư viện ảnh",
  BenefitsSection: "Cam kết / lợi ích",
  ProductSearch: "Tìm kiếm sản phẩm",
  FaqSection: "FAQ",
  CampaignBanner: "Banner chiến dịch",
  IconCard: "Thẻ icon",
  ProductGallery: "Thư viện ảnh sản phẩm",
  ProductHeading: "Tiêu đề sản phẩm",
  ProductPrice: "Giá sản phẩm",
  ProductVariants: "Chọn biến thể",
  ProductPurchase: "Mua hàng",
  ProductDescription: "Mô tả sản phẩm",
  ProductSpecs: "Thông số kỹ thuật",
  ProductReviews: "Đánh giá sản phẩm",
  ProductRelated: "Sản phẩm liên quan",
  CollectionListing: "Danh sách bộ sưu tập",
  StorySection: "Câu chuyện thương hiệu",
  TeamSection: "Đội ngũ",
  ContactSection: "Liên hệ",
  PolicySection: "Chính sách",
  TimelineSection: "Dòng thời gian",
  StatsSection: "Số liệu nổi bật",
  TestimonialsSection: "Cảm nhận khách hàng",
  FaqCategories: "FAQ theo danh mục",
};

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const FORBIDDEN_TEXT =
  /[<>]|(?:https?:\/\/|www\.|javascript:|data:|vbscript:)|(?:url|expression)\s*\(/i;
/** Slugs are single path segments: no whitespace, separators or query characters. */
const SLUG_PATTERN = /^[^\s/\\<>?#%]+$/;
/** Trusted media URLs from the server must be absolute http(s) or root-relative. */
const MEDIA_URL_PATTERN = /^(?:https?:\/\/|\/)/i;

export type AiLayoutMediaItem = {
  id: number;
  label: string;
  url: string;
  alt_text?: string | null;
  mime_type?: string | null;
  width?: number | null;
  height?: number | null;
};

export type AiLayoutBlock = {
  id: string;
  type: string;
  title?: string;
};

export const AI_LAYOUT_COPY_TYPES = [
  "HeroSection",
  "PromoBanner",
  "CategoryGrid",
  "ProductGrid",
  "ProductDescription",
  "ProductSpecs",
  "ProductReviews",
  "ProductRelated",
  "CollectionListing",
  "RichTextSection",
] as const;

export const isAiLayoutCopyType = (type: string): boolean =>
  (AI_LAYOUT_COPY_TYPES as readonly string[]).includes(type);

export const selectAiCopyRequestBlocks = (
  blocks: readonly AiLayoutBlock[],
): AiLayoutBlock[] => blocks.filter((block) => isAiLayoutCopyType(block.type));

export type AiLayoutShowcaseItem = {
  title: string;
  category_slug: string;
  media_id: number | null;
};

export type AiLayoutGalleryItem = {
  media_id: number;
};

export type AiLayoutSectionItem = AiLayoutShowcaseItem | AiLayoutGalleryItem;

/**
 * Trusted media row for every `media_id` referenced by the sections. The
 * server builds this list from the tenant media library; URLs are never taken
 * from the model output.
 */
export type AiLayoutResponseMedia = {
  id: number;
  url: string;
  alt_text: string | null;
  mime_type: string | null;
  width: number | null;
  height: number | null;
};

export type AiLayoutSection = {
  id: string | null;
  type: string;
  title: string | null;
  subtitle: string | null;
  cta: string | null;
  media_id: number | null;
  category_slug?: string | null;
  items?: AiLayoutSectionItem[] | null;
  columns?: AiLayoutSection[][] | null;
};

export type AiLayoutColors = {
  primary: string;
  background: string;
  foreground: string;
};

export type AiLayoutContextNode = {
  /** Exact opaque identity (synthetic for pre-ID legacy blocks). */
  id?: string;
  type: string;
  parent: number | null;
  slot?: string;
  title?: string;
  description?: string;
  buttonLabel?: string;
  preset?: string;
  align?: string;
  headingLevel?: string;
  headingSize?: string;
  headingWeight?: string;
  bodySize?: string;
  bodyWeight?: string;
};

export type AiLayoutContextColors = {
  primary?: string;
  background?: string;
  foreground?: string;
};

export type AiLayoutContext = {
  nodes: AiLayoutContextNode[];
  colors: AiLayoutContextColors;
};

export type AiLayoutResponse = {
  /** Present on current responses; optional only to parse legacy payloads. */
  action?: AiLayoutAction;
  sections: AiLayoutSection[];
  colors: AiLayoutColors | null;
  /** Present only when the server authorized media for this suggestion. */
  media?: AiLayoutResponseMedia[];
};

export type AiLayoutAutoPayload = {
  action: "auto";
  prompt: string;
  page: AiLayoutPage;
  blocks: AiLayoutBlock[];
  context: AiLayoutContext;
  media_ids?: never;
};

export type AiLayoutLegacyPayload = {
  action: AiLayoutAction;
  prompt: string;
  page: AiLayoutPage;
  blocks: AiLayoutBlock[];
  context?: AiLayoutContext;
  media_ids?: number[];
};

export type AiLayoutPayload = AiLayoutAutoPayload | AiLayoutLegacyPayload;

export type AiLayoutSourceBlock = {
  id: string;
  type: string;
  title: string | null;
  block: Record<string, unknown>;
};

export type AiLayoutSourceCollection = {
  blocks: AiLayoutBlock[];
  sources: AiLayoutSourceBlock[];
  error: string | null;
};

export class AiLayoutInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiLayoutInputError";
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const stableStringify = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(",")}}`;
  }
  const serialized = JSON.stringify(value);
  return serialized === undefined ? "null" : serialized;
};

export const layoutDataSignature = (value: unknown): string => stableStringify(value);

export const isHexLayoutColor = (value: unknown): value is string =>
  typeof value === "string" && HEX_COLOR.test(value.trim());

const isAiLayoutAction = (value: unknown): value is AiLayoutAction =>
  typeof value === "string" &&
  (AI_LAYOUT_ACTION_VALUES as readonly string[]).includes(value.trim());

const CONTEXT_SECRET_TEXT =
  /\b(?:api[_ -]?key|secret|password|mat khau|mật khẩu|access[_ -]?token|refresh[_ -]?token)\b|bearer\s+\S+/i;
const CONTEXT_PERSONAL_DATA =
  /\b[\w.+-]+@[\w-]+\.[\w.-]+\b|(?:\+?\d[\d\s.-]{7,}\d)/;

const normalizeContextText = (value: unknown, maxLength: number, preserveLineBreaks = false): string | undefined => {
  if (typeof value !== "string") {
    return undefined;
  }
  const source = preserveLineBreaks ? value.replace(/\r\n?|\u2028|\u2029/g, "\n") : value;
  const withoutControls = Array.from(source, (character) => {
    const code = character.charCodeAt(0);
    if (preserveLineBreaks && character === "\n") return character;
    return code < 32 || code === 127 ? " " : character;
  }).join("");
  const normalized = preserveLineBreaks
    ? withoutControls.split("\n").map((line) => line.replace(/\s+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim()
    : withoutControls.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return undefined;
  }
  // Folding whitespace for safety checks is unchanged even when sending
  // intentional paragraphs in RichText content.
  const safetyText = normalized.replace(/\s+/g, " ");
  if (
    FORBIDDEN_TEXT.test(safetyText) ||
    CONTEXT_SECRET_TEXT.test(safetyText) ||
    CONTEXT_PERSONAL_DATA.test(safetyText)
  ) {
    return undefined;
  }
  const truncated = preserveLineBreaks
    ? Array.from(normalized).slice(0, maxLength).join("").trim()
    : normalized.slice(0, maxLength).trim();
  return truncated || undefined;
};

const readContextBlock = (
  entry: unknown,
): { type: string; props: Record<string, unknown> } | null => {
  if (!isRecord(entry) || typeof entry.type !== "string" || !entry.type.trim()) {
    return null;
  }
  return {
    type: entry.type.trim(),
    props: isRecord(entry.props) ? entry.props : {},
  };
};

type LayoutTreeSource = {
  id: string;
  node: AiLayoutContextNode;
  block: Record<string, unknown>;
};

/**
 * Build a full ordered tree without sending raw props, media, URLs or customer
 * information. Root content and each legacy zone are separate sibling groups;
 * Grid children keep their parent index and slot. Every block receives a stable
 * identity for this draft, including old layouts whose children lack IDs.
 */
function collectLayoutTree(data: SitePageData): LayoutTreeSource[] {
  const top = collectTopLevelBlocks(data);
  if (top.error) throw new AiLayoutInputError(top.error);
  const validTypes = new Set<string>(SITE_PAGE_COMPONENT_TYPES);
  const sources: LayoutTreeSource[] = [];
  const used = new Set<string>();
  const reserved = new Set<string>();
  const readId = (record: Record<string, unknown>, props: Record<string, unknown>) =>
    typeof props.id === "string" && props.id.trim()
      ? props.id.trim()
      : typeof record.id === "string" && record.id.trim()
        ? record.id.trim()
        : null;
  // Reserve actual IDs before assigning synthetic nested identities.
  for (const source of top.sources) reserved.add(source.id);
  const reserve = (entry: unknown, depth: number): void => {
    if (depth > SITE_PAGE_MAX_DEPTH) throw new AiLayoutInputError("Bản nháp lồng quá sâu.");
    if (!isRecord(entry)) return;
    const props = isRecord(entry.props) ? entry.props : {};
    const id = readId(entry, props);
    if (id) reserved.add(id);
    if (entry.type === "GridSection") {
      for (const slot of SITE_PAGE_GRID_SLOT_NAMES) {
        const children = props[slot];
        if (Array.isArray(children)) children.forEach((child) => reserve(child, depth + 1));
      }
    }
  };
  const content = Array.isArray(data?.content) ? data.content : [];
  const zones = isRecord(data?.zones) ? data.zones : {};
  content.forEach((entry) => reserve(entry, 1));
  for (const entries of Object.values(zones)) {
    if (Array.isArray(entries)) entries.forEach((entry) => reserve(entry, 1));
  }

  const visit = (
    entry: unknown,
    parent: number | null,
    slot: string | undefined,
    depth: number,
    rootId?: string,
  ) => {
    if (depth > SITE_PAGE_MAX_DEPTH || sources.length >= SITE_PAGE_MAX_BLOCKS) {
      throw new AiLayoutInputError("Bản nháp vượt giới hạn độ sâu hoặc 100 khối.");
    }
    const block = readContextBlock(entry);
    if (!block || !isRecord(entry) || !validTypes.has(block.type)) {
      throw new AiLayoutInputError("Bản nháp có khối không hợp lệ.");
    }
    let id = rootId ?? readId(entry, block.props);
    if (!id) {
      let n = sources.length + 1;
      do { id = `ai-context-${n++}`; } while (reserved.has(id) || used.has(id));
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,149}$/.test(id) || used.has(id)) {
      throw new AiLayoutInputError("Mã khối trong bản nháp bị trùng hoặc không hợp lệ.");
    }
    used.add(id);
    const nodeIndex = sources.length;
    const node: AiLayoutContextNode = { id, type: block.type, parent };
    if (slot) node.slot = slot;
    const title = normalizeContextText(block.props.title ?? block.props.eyebrow, AI_LAYOUT_MAX_TITLE);
    if (title) node.title = title;
    const isRichText = block.type === "RichTextSection";
    const description = normalizeContextText(
      isRichText ? (block.props.content ?? block.props.description) : block.props.description,
      isRichText ? AI_LAYOUT_MAX_RICH_TEXT_BODY : AI_LAYOUT_MAX_SUBTITLE,
      isRichText,
    );
    if (description) node.description = description;
    const buttonLabel = normalizeContextText(block.props.buttonLabel, AI_LAYOUT_MAX_CTA);
    if (buttonLabel) node.buttonLabel = buttonLabel;
    const preset = normalizeContextText(block.props.preset, AI_LAYOUT_MAX_STYLE);
    if (preset) node.preset = preset;
    const align = normalizeContextText(block.props.textAlignment ?? block.props.align ?? block.props.alignment, AI_LAYOUT_MAX_STYLE);
    if (align) node.align = align;
    const styleFields = {
      headingLevel: ["auto", "h1", "h2", "h3", "h4"],
      headingSize: ["auto", "sm", "md", "lg", "xl"],
      headingWeight: ["auto", "normal", "medium", "semibold", "bold", "extrabold"],
      bodySize: ["auto", "sm", "md", "lg", "xl"],
      bodyWeight: ["auto", "normal", "medium", "semibold", "bold", "extrabold"],
    };
    for (const [field, values] of Object.entries(styleFields)) {
      const value = block.props[field];
      if (typeof value === "string" && values.includes(value)) {
        node[field as keyof typeof styleFields] = value;
      }
    }
    sources.push({ id, node, block: entry });
    if (block.type === "GridSection") {
      for (const slotName of SITE_PAGE_GRID_SLOT_NAMES) {
        const children = block.props[slotName];
        if (Array.isArray(children)) {
          children.forEach((child) => visit(child, nodeIndex, slotName, depth + 1));
        }
      }
    }
  };
  content.forEach((entry, index) => visit(entry, null, undefined, 1, top.sources[index]?.id));
  Object.entries(zones).forEach(([, entries], index) => {
    if (Array.isArray(entries)) {
      // Legacy zone names may contain arbitrary user text. Transport an
      // opaque group label and retain the real key only in local memory.
      entries.forEach((entry) => visit(entry, null, `legacy-zone-${index + 1}`, 1));
    }
  });
  return sources;
}

export function buildAiLayoutContext(data: SitePageData): AiLayoutContext {
  const nodes = collectLayoutTree(data).map((source) => source.node);
  const colors: AiLayoutContextColors = {};
  const baseRoot = isRecord(data?.root) ? data.root : {};
  const baseProps = isRecord(baseRoot.props) ? baseRoot.props : {};
  const theme = isRecord(baseProps.theme) ? baseProps.theme : {};
  for (const key of ["primary", "background", "foreground"] as const) {
    const value = theme[key];
    if (isHexLayoutColor(value)) {
      colors[key] = value.trim();
    }
  }

  return { nodes, colors };
}

const parseOptionalText = (value: unknown, field: string, maxLength: number, countCodePoints = false): string | null => {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== "string") {
    throw new AiLayoutInputError(`Trường ${field} trong gợi ý không hợp lệ.`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if ((countCodePoints ? Array.from(trimmed).length : trimmed.length) > maxLength) {
    throw new AiLayoutInputError(`Trường ${field} trong gợi ý vượt quá ${maxLength} ký tự.`);
  }
  if (FORBIDDEN_TEXT.test(trimmed)) {
    throw new AiLayoutInputError(
      `Trường ${field} chứa mã HTML/CSS/JS hoặc đường dẫn không được phép.`,
    );
  }
  return trimmed;
};

const assertRichTextFields = (section: AiLayoutSection): void => {
  if (section.cta !== null || section.media_id !== null || section.category_slug ||
      section.items?.length || section.columns?.length) {
    throw new AiLayoutInputError("Khối Văn bản chỉ hỗ trợ tiêu đề và nội dung chữ.");
  }
};

const parsePositiveMediaId = (value: unknown, invalidMessage: string): number | null => {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new AiLayoutInputError(invalidMessage);
  }
  return value;
};

const parseCategorySlug = (value: unknown): string | null => {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== "string") {
    throw new AiLayoutInputError("Trường slug danh mục trong gợi ý không hợp lệ.");
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > AI_LAYOUT_MAX_CATEGORY_SLUG || !SLUG_PATTERN.test(trimmed)) {
    throw new AiLayoutInputError("Slug danh mục trong gợi ý chỉ được chứa ký tự slug hợp lệ.");
  }
  return trimmed;
};

const parseShowcaseItems = (value: unknown): AiLayoutShowcaseItem[] => {
  if (!Array.isArray(value)) {
    throw new AiLayoutInputError("Danh sách mục trong gợi ý không hợp lệ.");
  }
  if (value.length > AI_LAYOUT_MAX_ITEMS) {
    throw new AiLayoutInputError(`Danh sách mục vượt quá ${AI_LAYOUT_MAX_ITEMS} mục.`);
  }
  return value.map((raw) => {
    if (!isRecord(raw)) {
      throw new AiLayoutInputError("Mục danh mục trong gợi ý không hợp lệ.");
    }
    const title = parseOptionalText(raw.title, "tên mục", AI_LAYOUT_MAX_TITLE);
    const slug = parseCategorySlug(raw.category_slug);
    if (!title || !slug) {
      throw new AiLayoutInputError("Mục danh mục trong gợi ý cần tên và slug danh mục.");
    }
    return {
      title,
      category_slug: slug,
      media_id: parsePositiveMediaId(raw.media_id, "Mã ảnh trong mục gợi ý không hợp lệ."),
    };
  });
};

const parseGalleryItems = (value: unknown): AiLayoutGalleryItem[] => {
  if (!Array.isArray(value)) {
    throw new AiLayoutInputError("Danh sách mục trong gợi ý không hợp lệ.");
  }
  if (value.length > AI_LAYOUT_MAX_ITEMS) {
    throw new AiLayoutInputError(`Danh sách mục vượt quá ${AI_LAYOUT_MAX_ITEMS} mục.`);
  }
  return value.map((raw) => {
    if (!isRecord(raw)) {
      throw new AiLayoutInputError("Mục thư viện ảnh trong gợi ý không hợp lệ.");
    }
    const mediaId = parsePositiveMediaId(raw.media_id, "Mã ảnh trong mục gợi ý không hợp lệ.");
    if (mediaId === null) {
      throw new AiLayoutInputError("Mục thư viện ảnh trong gợi ý cần mã ảnh.");
    }
    return { media_id: mediaId };
  });
};

function parseSectionRow(item: unknown, nested: boolean): AiLayoutSection {
  if (!isRecord(item)) {
    throw new AiLayoutInputError("Khối trong gợi ý không hợp lệ.");
  }
  if (typeof item.type !== "string" || !item.type.trim()) {
    throw new AiLayoutInputError("Khối trong gợi ý thiếu loại khối.");
  }
  const type = item.type.trim();

  let id: string | null = null;
  if (item.id !== null && item.id !== undefined) {
    if (typeof item.id !== "string") {
      throw new AiLayoutInputError("Mã khối trong gợi ý không hợp lệ.");
    }
    const trimmedId = item.id.trim();
    if (trimmedId.length > AI_LAYOUT_MAX_ID) {
      throw new AiLayoutInputError(`Mã khối trong gợi ý vượt quá ${AI_LAYOUT_MAX_ID} ký tự.`);
    }
    id = trimmedId || null;
  }

  if (nested) {
    if (id !== null) {
      throw new AiLayoutInputError(
        "Khối trong cột lưới phải là khối mới, không được dùng lại khối hiện có.",
      );
    }
    if (!(AI_LAYOUT_GRID_LEAF_TYPES as readonly string[]).includes(type)) {
      throw new AiLayoutInputError(`Khối "${type}" không được phép đặt trong cột lưới.`);
    }
  }

  const mediaId = parsePositiveMediaId(item.media_id, "Mã ảnh trong gợi ý không hợp lệ.");

  const categorySlug = parseCategorySlug(item.category_slug);
  if (categorySlug !== null && !AI_LAYOUT_CATEGORY_SLUG_TYPES.has(type)) {
    throw new AiLayoutInputError(`Slug danh mục không được hỗ trợ cho khối "${type}".`);
  }

  let items: AiLayoutSectionItem[] | null = null;
  if (item.items !== null && item.items !== undefined) {
    if (type === "CategoryShowcase") {
      items = parseShowcaseItems(item.items);
    } else if (type === "ImageGallery") {
      items = parseGalleryItems(item.items);
    } else {
      throw new AiLayoutInputError(`Danh sách mục không được hỗ trợ cho khối "${type}".`);
    }
  }

  let columns: AiLayoutSection[][] | null = null;
  if (item.columns !== null && item.columns !== undefined) {
    if (nested) {
      throw new AiLayoutInputError("Lưới bố cục không được lồng trong cột của lưới khác.");
    }
    if (type !== "GridSection") {
      throw new AiLayoutInputError('Cột bố cục chỉ được dùng cho khối "GridSection".');
    }
    if (!Array.isArray(item.columns) || item.columns.length < 1 || item.columns.length > 4) {
      throw new AiLayoutInputError("Lưới bố cục chỉ được có từ 1 đến 4 cột.");
    }
    columns = item.columns.map((column: unknown, index: number) => {
      if (!Array.isArray(column) || column.length === 0) {
        throw new AiLayoutInputError(`Cột ${index + 1} của lưới phải có ít nhất một khối.`);
      }
      return column.map((row) => parseSectionRow(row, true));
    });
  }

  return {
    id,
    type,
    title: parseOptionalText(item.title, "tiêu đề", AI_LAYOUT_MAX_TITLE),
    subtitle: parseOptionalText(item.subtitle, "mô tả", type === "RichTextSection" ? AI_LAYOUT_MAX_RICH_TEXT_BODY : AI_LAYOUT_MAX_SUBTITLE, type === "RichTextSection"),
    cta: parseOptionalText(item.cta, "nhãn nút", AI_LAYOUT_MAX_CTA),
    media_id: mediaId,
    ...(categorySlug !== null ? { category_slug: categorySlug } : {}),
    ...(items !== null ? { items } : {}),
    ...(columns !== null ? { columns } : {}),
  };
}

const parseResponseMedia = (value: unknown): AiLayoutResponseMedia[] => {
  if (!Array.isArray(value)) {
    throw new AiLayoutInputError("Danh sách ảnh trong gợi ý không hợp lệ.");
  }
  const seen = new Set<number>();
  return value.map((raw) => {
    if (!isRecord(raw)) {
      throw new AiLayoutInputError("Ảnh trong gợi ý không hợp lệ.");
    }
    const id = parsePositiveMediaId(raw.id, "Mã ảnh trong gợi ý không hợp lệ.");
    if (id === null) {
      throw new AiLayoutInputError("Ảnh trong gợi ý thiếu mã ảnh.");
    }
    if (seen.has(id)) {
      throw new AiLayoutInputError("Danh sách ảnh trong gợi ý bị trùng mã ảnh.");
    }
    seen.add(id);
    const url = typeof raw.url === "string" ? raw.url.trim() : "";
    if (!url || !MEDIA_URL_PATTERN.test(url)) {
      throw new AiLayoutInputError("Đường dẫn ảnh trong gợi ý không hợp lệ.");
    }
    const mimeType =
      typeof raw.mime_type === "string" && raw.mime_type.trim() ? raw.mime_type.trim() : null;
    if (mimeType !== null && !mimeType.startsWith("image/")) {
      throw new AiLayoutInputError("Ảnh trong gợi ý phải là tệp hình ảnh.");
    }
    return {
      id,
      url,
      alt_text: typeof raw.alt_text === "string" ? raw.alt_text : null,
      mime_type: mimeType,
      width: typeof raw.width === "number" && Number.isFinite(raw.width) ? raw.width : null,
      height: typeof raw.height === "number" && Number.isFinite(raw.height) ? raw.height : null,
    };
  });
};

export function parseAiLayoutResponse(payload: unknown): AiLayoutResponse {
  const data = unwrapData<unknown>(payload);
  if (!isRecord(data) || !Array.isArray(data.sections)) {
    throw new AiLayoutInputError("Phản hồi từ trợ lý AI không hợp lệ.");
  }
  if (data.sections.length > AI_LAYOUT_MAX_BLOCKS) {
    throw new AiLayoutInputError(
      `Gợi ý có quá ${AI_LAYOUT_MAX_BLOCKS} khối, vượt quá giới hạn cho phép.`,
    );
  }

  let action: AiLayoutAction | undefined;
  if (data.action !== undefined && data.action !== null) {
    if (!isAiLayoutAction(data.action)) {
      throw new AiLayoutInputError("Hành động trong gợi ý của trợ lý AI không hợp lệ.");
    }
    action = data.action.trim() as AiLayoutAction;
  }

  const sections: AiLayoutSection[] = data.sections.map((item) => parseSectionRow(item, false));

  let colors: AiLayoutColors | null = null;
  if (data.colors !== null && data.colors !== undefined) {
    if (!isRecord(data.colors)) {
      throw new AiLayoutInputError("Bảng màu trong gợi ý không hợp lệ.");
    }
    const { primary, background, foreground } = data.colors;
    if (
      !isHexLayoutColor(primary) ||
      !isHexLayoutColor(background) ||
      !isHexLayoutColor(foreground)
    ) {
      throw new AiLayoutInputError("Mã màu gợi ý phải có dạng #RRGGBB.");
    }
    colors = {
      primary: primary.trim(),
      background: background.trim(),
      foreground: foreground.trim(),
    };
  }

  let media: AiLayoutResponseMedia[] | undefined;
  if (data.media !== null && data.media !== undefined) {
    media = parseResponseMedia(data.media);
  }

  return {
    ...(action ? { action } : {}),
    sections,
    colors,
    ...(media ? { media } : {}),
  };
}

export function parseTenantMediaRows(payload: unknown): AiLayoutMediaItem[] {
  const rows = unwrapList<unknown>(payload);
  const items: AiLayoutMediaItem[] = [];
  for (const row of rows) {
    if (!isRecord(row)) {
      continue;
    }
    if (
      typeof row.id !== "number" ||
      !Number.isFinite(row.id) ||
      typeof row.url !== "string" ||
      !row.url.trim() ||
      !IMAGE_MIME_TYPES.has(typeof row.mime_type === "string" ? row.mime_type : "")
    ) {
      continue;
    }
    const altText = typeof row.alt_text === "string" ? row.alt_text : null;
    items.push({
      id: row.id,
      url: row.url.trim(),
      alt_text: altText,
      mime_type: typeof row.mime_type === "string" ? row.mime_type : null,
      width: typeof row.width === "number" ? row.width : null,
      height: typeof row.height === "number" ? row.height : null,
      label: altText?.trim() || `Ảnh #${row.id}`,
    });
  }
  return items;
}

export function collectTopLevelBlocks(
  data: SitePageData | null | undefined,
): AiLayoutSourceCollection {
  const rawContent: unknown = (data as { content?: unknown } | null | undefined)?.content;
  if (rawContent !== undefined && !Array.isArray(rawContent)) {
    return { blocks: [], sources: [], error: "Dữ liệu trang không hợp lệ." };
  }
  const content = Array.isArray(rawContent) ? rawContent : [];
  if (content.length > AI_LAYOUT_MAX_BLOCKS) {
    return {
      blocks: [],
      sources: [],
      error: `Trang có hơn ${AI_LAYOUT_MAX_BLOCKS} khối. Trợ lý bố cục chỉ hỗ trợ tối đa ${AI_LAYOUT_MAX_BLOCKS} khối.`,
    };
  }

  const providedIds = new Set<string>();
  for (const entry of content) {
    if (!isRecord(entry) || typeof entry.type !== "string" || !entry.type.trim()) {
      return { blocks: [], sources: [], error: "Dữ liệu trang không hợp lệ." };
    }
    const props = isRecord(entry.props) ? entry.props : {};
    const directId = typeof entry.id === "string" ? entry.id.trim() : "";
    const propsId = typeof props.id === "string" ? props.id.trim() : "";
    if (propsId || directId) {
      const id = propsId || directId;
      if (providedIds.has(id)) {
        return { blocks: [], sources: [], error: `Mã khối bị trùng trong bản nháp: ${id}.` };
      }
      providedIds.add(id);
    }
  }

  const usedIds = new Set<string>(providedIds);
  const sources: AiLayoutSourceBlock[] = [];
  const blocks: AiLayoutBlock[] = [];
  let idError: string | null = null;

  content.forEach((entry, index) => {
    if (idError) {
      return;
    }
    const record = entry as Record<string, unknown>;
    const type = (record.type as string).trim();
    const props = isRecord(record.props) ? record.props : {};
    const rawId = (typeof props.id === "string" && props.id.trim()) ||
      (typeof record.id === "string" && record.id.trim()) || null;
    let id = rawId;
    if (id) {
      if (id.length > AI_LAYOUT_MAX_ID) {
        idError = `Mã khối vượt quá ${AI_LAYOUT_MAX_ID} ký tự.`;
        return;
      }
    } else {
      let counter = index + 1;
      do {
        id = `block-${counter}`;
        counter += 1;
      } while (usedIds.has(id));
      usedIds.add(id);
    }

    const title = normalizeContextText(props.title, AI_LAYOUT_MAX_TITLE) ?? null;

    sources.push({ id, type, title, block: record });
    blocks.push({ id, type, ...(title ? { title } : {}) });
  });

  if (idError) {
    return { blocks: [], sources: [], error: idError };
  }

  return { blocks, sources, error: null };
}

const cloneDefaults = (defaults: Record<string, unknown>): Record<string, unknown> => {
  try {
    return JSON.parse(JSON.stringify(defaults)) as Record<string, unknown>;
  } catch {
    return { ...defaults };
  }
};

const defaultPropsFor = (type: AiLayoutCreateType): Record<string, unknown> => {
  const components = puckConfig.components as unknown as Record<
    string,
    { defaultProps?: Record<string, unknown> } | undefined
  >;
  const defaults = components[type]?.defaultProps;
  return isRecord(defaults) ? cloneDefaults(defaults) : {};
};

const collectExistingIds = (value: unknown, target: Set<string>, depth = 0): void => {
  if (depth > 20) {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectExistingIds(item, target, depth + 1);
    }
    return;
  }
  if (!isRecord(value)) {
    return;
  }
  if (typeof value.id === "string" && value.id.trim()) {
    target.add(value.id.trim());
  }
  for (const child of Object.values(value)) {
    if (typeof child === "object" && child !== null) {
      collectExistingIds(child, target, depth + 1);
    }
  }
};

const makeUniqueId = (type: AiLayoutCreateType, usedIds: Set<string>): string => {
  const slug = CREATE_TYPE_SLUG[type];
  let counter = 1;
  let candidate = `ai-${slug}-${counter}`;
  while (usedIds.has(candidate)) {
    counter += 1;
    candidate = `ai-${slug}-${counter}`;
  }
  return candidate;
};

const toMediaValue = (item: AiLayoutMediaItem | AiLayoutResponseMedia): MediaValue => ({
  mediaId: item.id,
  alt: item.alt_text ?? undefined,
  media: {
    url: item.url,
    alt_text: item.alt_text ?? null,
    mime_type: item.mime_type ?? null,
    ...(item.width !== null && item.width !== undefined ? { width: item.width } : {}),
    ...(item.height !== null && item.height !== undefined ? { height: item.height } : {}),
  },
});

const isCreateType = (type: string): type is AiLayoutCreateType =>
  (AI_LAYOUT_CREATE_TYPES as readonly string[]).includes(type);

const COPY_FIELD_MAP: Record<
  string,
  { title?: string; subtitle?: string; cta?: string }
> = {
  HeroSection: { title: "title", subtitle: "description", cta: "buttonLabel" },
  PromoBanner: { title: "title", subtitle: "description", cta: "buttonLabel" },
  CategoryGrid: { title: "title" },
  ProductGrid: { title: "title" },
  ProductDescription: { title: "title" },
  ProductSpecs: { title: "title" },
  ProductReviews: { title: "title" },
  ProductRelated: { title: "title" },
  CollectionListing: { title: "title" },
  RichTextSection: { title: "title", subtitle: "content" },
};

export type BuildAiLayoutChangeInput = {
  action?: AiLayoutAction;
  page?: AiLayoutPage;
  baseData: SitePageData;
  response: AiLayoutResponse;
  selectedMediaIds: number[];
  mediaLibrary: AiLayoutMediaItem[];
};

export type AiLayoutChange = {
  data: SitePageData;
  summary: string;
  changed: boolean;
  addedIds: string[];
};

/**
 * Reorder by exact ID inside each original sibling group. A flat DFS order
 * must describe the same tree, not a reparent/move across columns. References
 * to entire legacy zones and nested props stay local and unchanged.
 */
function reorderFullTree(baseData: SitePageData, sections: AiLayoutSection[]): SitePageData {
  const sources = collectLayoutTree(baseData);
  const byId = new Map(sources.map((source) => [source.id, source]));
  if (sections.length !== sources.length) {
    throw new AiLayoutInputError("Trợ lý không trả về đầy đủ cây khối hiện có.");
  }
  const ranks = new Map<string, number>();
  sections.forEach((section, index) => {
    const source = section.id && byId.get(section.id);
    if (!source || ranks.has(source.id) || source.node.type !== section.type) {
      throw new AiLayoutInputError("Thứ tự AI chứa mã khối thiếu, trùng hoặc sai loại.");
    }
    ranks.set(source.id, index);
  });
  const group = (parent: number | null, slot?: string) =>
    sources.filter((source) => source.node.parent === parent && source.node.slot === slot)
      .sort((a, b) => ranks.get(a.id)! - ranks.get(b.id)!);
  const idsInOrder: string[] = [];
  const sourceIndex = new Map(sources.map((source, index) => [source.id, index]));
  const renderGroup = (siblings: LayoutTreeSource[]): Record<string, unknown>[] =>
    siblings.map((source) => {
      idsInOrder.push(source.id);
      if (source.node.type !== "GridSection" || !isRecord(source.block.props)) return source.block;
      const props = { ...source.block.props };
      for (const slot of SITE_PAGE_GRID_SLOT_NAMES) {
        if (Array.isArray(props[slot])) {
          props[slot] = renderGroup(group(sourceIndex.get(source.id)!, slot));
        }
      }
      return { ...source.block, props };
    });
  const content = renderGroup(group(null, undefined));
  const originalZones: Record<string, unknown> = isRecord(baseData.zones) ? baseData.zones : {};
  const zones = { ...originalZones };
  Object.keys(originalZones).forEach((zoneKey, index) => {
    if (Array.isArray(originalZones[zoneKey])) {
      zones[zoneKey] = renderGroup(group(null, `legacy-zone-${index + 1}`));
    }
  });
  if (idsInOrder.some((id, index) => id !== sections[index]?.id)) {
    throw new AiLayoutInputError("Chỉ sắp xếp khối trong cùng cột hoặc nhóm, không chuyển khối sang cha/cột khác.");
  }
  return {
    ...baseData, content: content as unknown as SitePageData["content"],
    ...(baseData.zones ? { zones } : {}),
  } as unknown as SitePageData;
}

const proposalPreview = (value: unknown, limit = 90): string | undefined => {
  const clean = normalizeContextText(value, AI_LAYOUT_MAX_RICH_TEXT_BODY);
  if (!clean) return undefined;
  const chars = Array.from(clean);
  return chars.length > limit ? `${chars.slice(0, limit).join("").trim()}…` : clean;
};

const proposalBlockName = (type: string, value?: unknown): string => {
  const label = AI_LAYOUT_BLOCK_LABELS[type] ?? type;
  const title = proposalPreview(value, 60);
  return title ? `${label} “${title}”` : label;
};

const proposalList = (heading: string, steps: string[], fallback = "Không có thay đổi."): string =>
  steps.length ? `${heading}\n${steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}` : fallback;

const treeGroupLabel = (source: LayoutTreeSource, sources: LayoutTreeSource[]): string => {
  if (source.node.parent !== null) {
    const parent = sources[source.node.parent];
    const column = source.node.slot?.match(/^column(\d+)$/)?.[1];
    return `${column ? `cột ${column}` : "nhóm con"} của ${proposalBlockName(parent.node.type, parent.node.title)}`;
  }
  const zone = source.node.slot?.match(/^legacy-zone-(\d+)$/)?.[1];
  return zone ? `nhóm bố cục cũ ${zone}` : "trang";
};

const describeReorder = (sources: LayoutTreeSource[], ids: string[]): string[] => {
  const rank = new Map(ids.map((id, index) => [id, index]));
  const groups = new Map<string, LayoutTreeSource[]>();
  for (const source of sources) {
    const key = JSON.stringify([source.node.parent, source.node.slot]);
    const siblings = groups.get(key) ?? [];
    siblings.push(source);
    groups.set(key, siblings);
  }
  const steps: string[] = [];
  for (const siblings of groups.values()) {
    // Full-tree validation has already confirmed each ID belongs to this group.
    const ordered = [...siblings].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
    ordered.forEach((source, index) => {
      const before = siblings.indexOf(source);
      if (before !== index) steps.push(`Đổi vị trí ${proposalBlockName(source.node.type, source.node.title)} trong ${treeGroupLabel(source, sources)}: ${before + 1} → ${index + 1}.`);
    });
  }
  return steps;
};

const describeCreatedBlock = (raw: unknown, location: string, steps: string[]): void => {
  const block = readContextBlock(raw);
  if (!block) return;
  const { type, props } = block;
  const name = proposalBlockName(type, props.title);
  const details: string[] = [];
  const body = proposalPreview(type === "RichTextSection" ? props.content : props.description);
  if (body) details.push(`Nội dung: “${body}”`);
  const cta = proposalPreview(props.buttonLabel);
  if (cta) details.push(`Nút: “${cta}”`);
  if (props.image) details.push("Có ảnh thư viện");
  if (type === "ImageGallery" && Array.isArray(props.images)) details.push(`${props.images.length} ảnh thư viện`);
  if (type === "ProductGrid" && props.source === "category") {
    const category = proposalPreview(props.categorySlug);
    if (category) details.push(`Danh mục: “${category}”`);
  }
  if (type === "CategoryShowcase" && Array.isArray(props.items)) {
    const names = props.items.flatMap((item) => {
      const title = isRecord(item) ? proposalPreview(item.title, 35) : undefined;
      return title ? [title] : [];
    });
    details.push(`${props.items.length} mục danh mục${names.length ? `: ${names.slice(0, 3).join(", ")}${names.length > 3 ? ", …" : ""}` : ""}`);
  }
  if (type === "GridSection" && typeof props.activeColumns === "number") details.push(`${props.activeColumns} cột`);
  steps.push(`Thêm ${name} ở ${location}.${details.length ? ` ${details.join("; ")}.` : ""}`);
  if (type === "GridSection") {
    SITE_PAGE_GRID_SLOT_NAMES.forEach((slot, index) => {
      const children = props[slot];
      if (Array.isArray(children)) children.forEach((child, childIndex) =>
        describeCreatedBlock(child, `${location}, cột ${index + 1}, vị trí ${childIndex + 1}`, steps));
    });
  }
};

export function buildAiLayoutChange({
  action,
  page = "home",
  baseData,
  response,
  selectedMediaIds,
  mediaLibrary,
}: BuildAiLayoutChangeInput): AiLayoutChange {
  if (!isAiLayoutAction(action)) {
    throw new AiLayoutInputError("Phản hồi từ trợ lý AI thiếu hành động hợp lệ.");
  }
  if (response.action !== undefined && response.action !== action) {
    throw new AiLayoutInputError("Phản hồi AI không khớp thao tác yêu cầu.");
  }
  if (!isAiLayoutActionAllowedForPage(page, action)) {
    throw new AiLayoutInputError("Màu sắc dùng chung toàn cửa hàng. Hãy mở Màu sắc ở thanh công cụ để chỉnh tại trang chủ.");
  }

  const collection = collectTopLevelBlocks(baseData);
  if (collection.error) {
    throw new AiLayoutInputError(collection.error);
  }

  const baseContent = (Array.isArray(baseData.content) ? baseData.content : []) as unknown[];
  let nextData: SitePageData;
  let summary: string;
  const addedIds: string[] = [];

  if (action === "create") {
    // When the server returns a trusted media list it is the only allowed
    // source of images; legacy responses keep the media-library selection flow.
    const trustedMedia = response.media;
    const mediaById = new Map<number, AiLayoutMediaItem | AiLayoutResponseMedia>(
      trustedMedia
        ? trustedMedia.map((item) => [item.id, item])
        : mediaLibrary.map((item) => [item.id, item]),
    );
    if (!trustedMedia) {
      const uniqueSelected = Array.from(new Set(selectedMediaIds));
      if (uniqueSelected.length > AI_LAYOUT_MAX_MEDIA_IDS) {
        throw new AiLayoutInputError(`Chỉ được gửi tối đa ${AI_LAYOUT_MAX_MEDIA_IDS} ảnh thư viện.`);
      }
    }
    const selectedSet = new Set(Array.from(new Set(selectedMediaIds)));
    const resolveMediaValue = (mediaId: number): MediaValue => {
      if (!trustedMedia && !selectedSet.has(mediaId)) {
        throw new AiLayoutInputError(
          "Trợ lý đã chọn ảnh không nằm trong thư viện ảnh bạn cung cấp.",
        );
      }
      const item = mediaById.get(mediaId);
      if (!item) {
        throw new AiLayoutInputError(
          trustedMedia
            ? "Trợ lý đã chọn ảnh không có trong danh sách ảnh được cấp cho gợi ý."
            : "Không tìm thấy ảnh thư viện tương ứng với gợi ý của trợ lý.",
        );
      }
      return toMediaValue(item);
    };

    const usedIds = new Set<string>();
    collectExistingIds(baseData, usedIds);
    const sourceById = new Map(collection.sources.map((source) => [source.id, source]));
    const seenExistingIds = new Set<string>();
    let createdCount = 0;
    let reusedCount = 0;

    // Maps one parsed section (top-level or grid leaf) to real Puck props.
    const buildCreatedProps = (
      section: AiLayoutSection,
      id: string,
      media: MediaValue | null,
    ): Record<string, unknown> => {
      const props = defaultPropsFor(section.type as AiLayoutCreateType);
      props.id = id;
      if (section.title !== null) {
        props.title = section.title;
      }

      switch (section.type) {
        case "HeroSection":
        case "PromoBanner":
        case "SplitHeroSection": {
          if (section.subtitle !== null) {
            props.description = section.subtitle;
          }
          if (section.cta !== null) {
            props.buttonLabel = section.cta;
          }
          if (section.category_slug) {
            props.buttonHref = `/collections/${section.category_slug}`;
          }
          if (media) {
            props.image = media;
          }
          break;
        }
        case "RichTextSection": {
          const title = parseOptionalText(section.title, "tiêu đề văn bản", AI_LAYOUT_MAX_TITLE);
          const body = parseOptionalText(section.subtitle, "nội dung văn bản", AI_LAYOUT_MAX_RICH_TEXT_BODY, true);
          assertRichTextFields(section);
          if (!body) {
            throw new AiLayoutInputError("Khối Văn bản mới phải có nội dung.");
          }
          // Blank title intentionally means a body-only block; never leave
          // Puck's default placeholder heading/content in generated text.
          props.title = title ?? "";
          props.content = body;
          break;
        }
        case "ProductGrid": {
          if (section.category_slug) {
            props.source = "category";
            props.categorySlug = section.category_slug;
          }
          break;
        }
        case "CategoryShowcase": {
          const items = (section.items ?? []) as AiLayoutShowcaseItem[];
          props.items = items.map((item) => ({
            title: item.title,
            href: `/collections/${item.category_slug}`,
            image: item.media_id !== null ? resolveMediaValue(item.media_id) : null,
          }));
          break;
        }
        case "ImageGallery": {
          const items = (section.items ?? []) as AiLayoutGalleryItem[];
          props.images = items.map((item) => resolveMediaValue(item.media_id));
          break;
        }
        case "GridSection": {
          // Equal widths come from existing presets; leaves are new blocks
          // placed into the matching Puck slot columns.
          const columns = section.columns ?? [];
          if (columns.length === 0) {
            throw new AiLayoutInputError("Trợ lý trả về lưới bố cục không có cột nào.");
          }
          props.preset = AI_LAYOUT_GRID_PRESET_BY_COLUMN_COUNT[columns.length];
          props.activeColumns = columns.length;
          columns.forEach((column, columnIndex) => {
            props[`column${columnIndex + 1}`] = column.map((leaf) => {
              const leafId = makeUniqueId(leaf.type as AiLayoutCreateType, usedIds);
              usedIds.add(leafId);
              addedIds.push(leafId);
              createdCount += 1;
              const leafMedia = leaf.media_id !== null ? resolveMediaValue(leaf.media_id) : null;
              return { type: leaf.type, props: buildCreatedProps(leaf, leafId, leafMedia) };
            });
          });
          break;
        }
        default:
          break;
      }

      return props;
    };

    const blocks = response.sections.map((section) => {
      if (section.id !== null) {
        const source = sourceById.get(section.id);
        if (!source) {
          throw new AiLayoutInputError("Trợ lý trả về khối không tồn tại trong bản nháp.");
        }
        if (seenExistingIds.has(section.id)) {
          throw new AiLayoutInputError("Trợ lý trả về khối bị trùng trong bố cục.");
        }
        if (section.type !== source.type) {
          throw new AiLayoutInputError(
            "Trợ lý đã thay đổi loại khối; khối hiện có phải được giữ nguyên.",
          );
        }
        seenExistingIds.add(section.id);
        reusedCount += 1;
        // Referenced blocks are reused verbatim: nested slots, links, media
        // and props stay untouched, and section text fields are ignored.
        return source.block;
      }

      if (!isCreateType(section.type)) {
        throw new AiLayoutInputError(
          `Trợ lý chỉ được tạo các khối bố cục được hỗ trợ (không hỗ trợ "${section.type}").`,
        );
      }

      let media: MediaValue | null = null;
      if (section.media_id !== null) {
        media = resolveMediaValue(section.media_id);
      }

      const id = makeUniqueId(section.type, usedIds);
      usedIds.add(id);
      addedIds.push(id);
      createdCount += 1;

      return { type: section.type, props: buildCreatedProps(section, id, media) };
    });

    if (reusedCount + createdCount > AI_LAYOUT_MAX_BLOCKS) {
      throw new AiLayoutInputError(
        `Bố cục gợi ý có quá ${AI_LAYOUT_MAX_BLOCKS} khối, vượt quá giới hạn cho phép.`,
      );
    }

    const newSections = response.sections.filter((section) => section.id === null);
    if (newSections.length > 0 && newSections.every((section) => section.type === "RichTextSection")) {
      const retainedIds = response.sections.filter((section) => section.id !== null).map((section) => section.id);
      if (retainedIds.length !== collection.sources.length ||
          collection.sources.some((source, index) => retainedIds[index] !== source.id)) {
        throw new AiLayoutInputError("Thêm khối Văn bản phải giữ nguyên tất cả các khối đang có và thứ tự của chúng.");
      }
    }

    if (page === "product" || page === "collection") {
      const missing = collection.sources
        .filter((source) => !seenExistingIds.has(source.id))
        .map((source) => source.id);
      if (missing.length > 0) {
        throw new AiLayoutInputError(
          `Trang ${
            page === "product" ? "sản phẩm" : "bộ sưu tập"
          } phải giữ lại đủ mỗi khối hiện có đúng một lần (thiếu: ${missing.join(", ")}).`,
        );
      }
    }

    if (blocks.length === 0) {
      throw new AiLayoutInputError("Trợ lý không trả về khối nào để tạo bố cục.");
    }

    nextData = { ...baseData, content: blocks } as unknown as SitePageData;
    const steps: string[] = [];
    collection.sources.forEach((source, index) => {
      if (!seenExistingIds.has(source.id)) steps.push(`Bỏ ${proposalBlockName(source.type, source.title)} ở vị trí ${index + 1} (gồm cả các khối con nếu có).`);
    });
    const retainedBefore = collection.sources.filter((source) => seenExistingIds.has(source.id));
    const retainedAfter = response.sections.filter((section) => section.id !== null);
    response.sections.forEach((section, index) => {
      if (section.id === null) {
        describeCreatedBlock(blocks[index], `vị trí ${index + 1} trên trang`, steps);
      } else {
        const source = sourceById.get(section.id)!;
        if (retainedBefore.indexOf(source) !== retainedAfter.indexOf(section)) {
          steps.push(`Đổi thứ tự ${proposalBlockName(source.type, source.title)} đến vị trí ${index + 1} trên trang.`);
        }
      }
    });
    summary = proposalList("Bố cục đề xuất:", steps);
  } else if (action === "reorder") {
    const { sources } = collection;
    const tree = collectLayoutTree(baseData);
    if (tree.length > sources.length && response.sections.length === tree.length) {
      nextData = reorderFullTree(baseData, response.sections);
      const steps = describeReorder(tree, response.sections.map((section) => section.id!));
      summary = proposalList("Thứ tự đề xuất:", steps);
      if (steps.length) summary += "\n\nGiữ nguyên cột, liên kết và nội dung.";
    } else {
      // Compatibility with old servers/explicit reorder: top-level permutation,
      // preserving the entire attached subtree of each root block verbatim.
      if (response.sections.length !== sources.length) {
        throw new AiLayoutInputError(
          "Trợ lý không trả về đúng danh sách khối hiện có để sắp xếp lại.",
        );
      }
      const sourceById = new Map(sources.map((source) => [source.id, source]));
      const seen = new Set<string>();
      const ordered = response.sections.map((section) => {
        if (section.id === null) {
          throw new AiLayoutInputError("Khối sắp xếp lại phải giữ nguyên mã khối hiện có.");
        }
        const source = sourceById.get(section.id);
        if (!source) {
          throw new AiLayoutInputError("Trợ lý trả về khối không tồn tại trong bản nháp.");
        }
        if (seen.has(section.id)) {
          throw new AiLayoutInputError("Trợ lý trả về khối bị trùng trong danh sách sắp xếp.");
        }
        if (section.type !== source.type) {
          throw new AiLayoutInputError(
            "Trợ lý đã thay đổi loại khối; chỉ được phép sắp xếp lại thứ tự khối hiện có.",
          );
        }
        seen.add(section.id);
        return source.block;
      });
      if (seen.size !== sources.length) {
        throw new AiLayoutInputError("Trợ lý đã bỏ sót khối khi sắp xếp lại.");
      }

      nextData = { ...baseData, content: ordered } as unknown as SitePageData;
      const steps = response.sections.flatMap((section, index) => {
        const source = sourceById.get(section.id!)!;
        const before = sources.indexOf(source);
        return before === index ? [] : [`Đổi vị trí ${proposalBlockName(source.type, source.title)} trên trang: ${before + 1} → ${index + 1}.`];
      });
      summary = proposalList("Thứ tự đề xuất:", steps);
    }
  } else if (action === "copy") {
    // Use the exact, locally reconstructed full tree. Never use AI-provided
    // indexes or new parent/slot values to target an existing block.
    const sources = collectLayoutTree(baseData);
    const allSourceById = new Map(sources.map((source) => [source.id, source]));
    const sectionsById = new Map<string, AiLayoutSection>();
    for (const section of response.sections) {
      if (section.id === null) {
        throw new AiLayoutInputError("Cập nhật nội dung chữ phải giữ nguyên mã khối hiện có.");
      }
      const source = allSourceById.get(section.id);
      if (!source) {
        throw new AiLayoutInputError("Trợ lý trả về khối không tồn tại trong bản nháp.");
      }
      if (!isAiLayoutCopyType(source.node.type)) {
        throw new AiLayoutInputError(
          `Trợ lý chỉ được cập nhật nội dung chữ trên khối được hỗ trợ (không hỗ trợ "${source.node.type}").`,
        );
      }
      if (sectionsById.has(section.id)) {
        throw new AiLayoutInputError("Trợ lý trả về khối bị trùng trong danh sách cập nhật.");
      }
      if (section.type !== source.node.type) {
        throw new AiLayoutInputError(
          "Trợ lý đã thay đổi loại khối; chỉ được phép cập nhật chữ trên khối hiện có.",
        );
      }
      if (section.type === "RichTextSection") {
        assertRichTextFields(section);
        const title = parseOptionalText(section.title, "tiêu đề văn bản", AI_LAYOUT_MAX_TITLE);
        const subtitle = parseOptionalText(section.subtitle, "nội dung văn bản", AI_LAYOUT_MAX_RICH_TEXT_BODY, true);
        if (!title && !subtitle) {
          throw new AiLayoutInputError("Cần tiêu đề hoặc nội dung chữ để cập nhật khối Văn bản.");
        }
        sectionsById.set(section.id, { ...section, title, subtitle });
      } else {
        sectionsById.set(section.id, section);
      }
    }
    if (sectionsById.size === 0) {
      throw new AiLayoutInputError("Trợ lý chưa chọn khối nào để cập nhật nội dung chữ.");
    }

    const copySteps: string[] = [];
    let sourceIndex = 0;
    // Traverse the same root, grid-slot and legacy-zone order as the context.
    // Only changed blocks and their local ancestors are cloned; IDs, parents,
    // slot order, typography, links, media and unrelated fields remain intact.
    const rewrite = (raw: unknown): unknown => {
      const source = sources[sourceIndex++];
      if (!source || source.block !== raw) {
        throw new AiLayoutInputError("Cây khối thay đổi trong khi chuẩn bị cập nhật nội dung chữ.");
      }
      const originalProps = isRecord(source.block.props) ? source.block.props : {};
      let props = originalProps;
      const section = sectionsById.get(source.id);
      const mapping = COPY_FIELD_MAP[source.node.type];
      if (section && mapping) {
        const changes: string[] = [];
        const applyText = (value: string | null, propKey: string | undefined, label: string) => {
          if (!propKey || value === null || originalProps[propKey] === value) return;
          if (props === originalProps) props = { ...originalProps };
          props[propKey] = value;
          const preview = proposalPreview(value);
          changes.push(preview ? `${label} mới: “${preview}”` : `cập nhật ${label.toLowerCase()}`);
        };
        applyText(section.title, mapping.title, "Tiêu đề");
        applyText(section.subtitle, mapping.subtitle, "Nội dung");
        applyText(section.cta, mapping.cta, "Nhãn nút");
        if (changes.length) {
          const siblings = sources.filter((candidate) => candidate.node.parent === source.node.parent && candidate.node.slot === source.node.slot);
          const position = siblings.indexOf(source) + 1;
          copySteps.push(`Cập nhật ${proposalBlockName(source.node.type, source.node.title)} tại vị trí ${position} trong ${treeGroupLabel(source, sources)}. ${changes.join("; ")}.`);
        }
      }
      if (source.node.type === "GridSection") {
        for (const slot of SITE_PAGE_GRID_SLOT_NAMES) {
          const children = originalProps[slot];
          if (!Array.isArray(children)) continue;
          const next = children.map(rewrite);
          if (next.some((child, index) => child !== children[index])) {
            if (props === originalProps) props = { ...originalProps };
            props[slot] = next;
          }
        }
      }
      return props === originalProps ? raw : { ...source.block, props };
    };
    const content = baseContent.map(rewrite);
    const originalZones: Record<string, unknown> = isRecord(baseData.zones) ? baseData.zones : {};
    let zones = originalZones;
    for (const [key, entries] of Object.entries(originalZones)) {
      if (!Array.isArray(entries)) continue;
      const next = entries.map(rewrite);
      if (next.some((entry, index) => entry !== entries[index])) {
        if (zones === originalZones) zones = { ...originalZones };
        zones[key] = next;
      }
    }
    if (sourceIndex !== sources.length) {
      throw new AiLayoutInputError("Danh sách khối cập nhật không khớp cây bản nháp.");
    }
    nextData = {
      ...baseData, content,
      ...(zones !== originalZones ? { zones } : {}),
    } as unknown as SitePageData;
    summary = proposalList("Nội dung đề xuất:", copySteps, "Không có nội dung chữ nào thay đổi.");
  } else {
    if (response.sections.length !== 0) {
      throw new AiLayoutInputError("Gợi ý bảng màu chỉ được thay đổi màu sắc, không thay đổi khối.");
    }
    if (!response.colors) {
      throw new AiLayoutInputError("Trợ lý không trả về bảng màu hợp lệ.");
    }
    const { primary, background, foreground } = response.colors;
    if (
      !isHexLayoutColor(primary) ||
      !isHexLayoutColor(background) ||
      !isHexLayoutColor(foreground)
    ) {
      throw new AiLayoutInputError("Mã màu gợi ý phải có dạng #RRGGBB.");
    }

    const baseRoot = isRecord(baseData.root) ? baseData.root : {};
    const baseProps = isRecord(baseRoot.props) ? baseRoot.props : {};
    const existingTheme = isRecord(baseProps.theme) ? baseProps.theme : {};
    const nextTheme = {
      ...existingTheme,
      primary: primary.trim(),
      background: background.trim(),
      foreground: foreground.trim(),
    };

    nextData = {
      ...baseData,
      root: {
        ...baseRoot,
        props: {
          ...baseProps,
          theme: nextTheme,
        },
      },
    } as unknown as SitePageData;
    const colorLabels = { primary: "Màu chính", background: "Màu nền", foreground: "Màu chữ" } as const;
    const steps = (Object.keys(colorLabels) as Array<keyof typeof colorLabels>)
      .flatMap((key) => existingTheme[key] === nextTheme[key] ? [] : [`${colorLabels[key]}: ${nextTheme[key]}`]);
    summary = proposalList("Đổi màu trang:", steps);
  }

  const validation = validateSitePageDraftData(nextData);
  if (!validation.valid) {
    throw new AiLayoutInputError(
      `Bố cục gợi ý không hợp lệ: ${validation.issues[0]?.message ?? "dữ liệu không hợp lệ"}`,
    );
  }

  return {
    data: nextData,
    summary,
    changed: layoutDataSignature(nextData) !== layoutDataSignature(baseData),
    addedIds,
  };
}
