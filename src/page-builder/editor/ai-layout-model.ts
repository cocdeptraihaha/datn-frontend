import type { AiLayoutKey } from "@/lib/aiAssistant";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { parseLayoutSlug } from "@/page-builder/layout-slugs";
import { puckConfig } from "@/page-builder/config/puck.config";
import {
  SITE_PAGE_GRID_SLOT_NAMES,
  SITE_PAGE_MAX_BLOCKS,
  SITE_PAGE_MAX_DEPTH,
  validateSitePageDraftData,
} from "@/page-builder/site-page-schema";
import type { GridPreset, MediaValue, SitePageData } from "@/page-builder/types";

export const AI_LAYOUT_MAX_PROMPT = 500;
export const AI_LAYOUT_MAX_BLOCKS = SITE_PAGE_MAX_BLOCKS;
export const AI_LAYOUT_MAX_ID = 150;
export const AI_LAYOUT_MAX_TITLE = 255;
export const AI_LAYOUT_MAX_SUBTITLE = 1000;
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
 * Every Puck page shares the same four AI capabilities. Merchant channel,
 * `site_pages.manage` permission and the shop's effective `layout_*` switches
 * are enforced by the backend.
 */
export const aiLayoutActionsForPage = (page: AiLayoutPage): AiLayoutAction[] => {
  void page;
  return [...AI_LAYOUT_ACTION_VALUES];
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
    description: "Tạo bố cục từ các khối hero, danh mục, sản phẩm, thư viện ảnh, lưới cột và banner.",
    placeholder: "Ví dụ: Tạo trang chủ cho cửa hàng đồ gia dụng, mở đầu bằng hero giới thiệu bộ sưu tập mới.",
  },
  {
    value: "reorder",
    label: "Sắp xếp lại",
    description: "Đổi thứ tự các khối hiện có, giữ nguyên nội dung, khối lồng và liên kết.",
    placeholder: "Ví dụ: Đưa khối quan trọng lên đầu trang, sắp xếp lại các khối còn lại.",
  },
  {
    value: "colors",
    label: "Gợi ý bảng màu",
    description: "Đề xuất màu chính, màu nền và màu chữ hài hòa cho cửa hàng.",
    placeholder: "Ví dụ: Bảng màu xanh lá dịu, nền kem sáng và chữ xanh đậm cho cửa hàng thực phẩm hữu cơ.",
  },
  {
    value: "copy",
    label: "Tối ưu nội dung chữ",
    description: "Gợi ý tiêu đề, mô tả và nhãn nút cho khối hiện có, giữ nguyên bố cục và liên kết.",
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
  type: string;
  parent: number | null;
  slot?: string;
  title?: string;
  description?: string;
  buttonLabel?: string;
  preset?: string;
  align?: string;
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

const normalizeContextText = (value: unknown, maxLength: number): string | undefined => {
  if (typeof value !== "string") {
    return undefined;
  }
  const withoutControls = Array.from(value, (character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127 ? " " : character;
  }).join("");
  const normalized = withoutControls.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return undefined;
  }
  if (
    FORBIDDEN_TEXT.test(normalized) ||
    CONTEXT_SECRET_TEXT.test(normalized) ||
    CONTEXT_PERSONAL_DATA.test(normalized)
  ) {
    return undefined;
  }
  const truncated = normalized.slice(0, maxLength).trim();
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

/**
 * Builds the bounded, non-media context sent with an `auto` layout request.
 * Nodes are emitted depth-first (top-level blocks then their Puck slots) with
 * the parent as an earlier node index, and only allowlisted short plain texts
 * plus the three theme colors are included.
 */
export function buildAiLayoutContext(data: SitePageData): AiLayoutContext {
  const nodes: AiLayoutContextNode[] = [];
  const rawContent: unknown = (data as { content?: unknown } | null | undefined)?.content;
  const content = Array.isArray(rawContent) ? rawContent : [];

  const visitBlock = (
    entry: unknown,
    parent: number | null,
    slot: string | undefined,
    depth: number,
  ): void => {
    if (depth > SITE_PAGE_MAX_DEPTH) {
      return;
    }
    const block = readContextBlock(entry);
    if (!block) {
      return;
    }

    const nodeIndex = nodes.length;
    const node: AiLayoutContextNode = { type: block.type, parent };
    if (slot) {
      const safeSlot = normalizeContextText(slot, AI_LAYOUT_MAX_SLOT);
      if (safeSlot) {
        node.slot = safeSlot;
      }
    }
    const title = normalizeContextText(block.props.title, AI_LAYOUT_MAX_TITLE);
    if (title) {
      node.title = title;
    }
    const rawDescription =
      block.type === "RichTextSection"
        ? (block.props.content ?? block.props.description)
        : block.props.description;
    const description = normalizeContextText(rawDescription, AI_LAYOUT_MAX_SUBTITLE);
    if (description) {
      node.description = description;
    }
    const buttonLabel = normalizeContextText(block.props.buttonLabel, AI_LAYOUT_MAX_CTA);
    if (buttonLabel) {
      node.buttonLabel = buttonLabel;
    }
    const preset = normalizeContextText(block.props.preset, AI_LAYOUT_MAX_STYLE);
    if (preset) {
      node.preset = preset;
    }
    const align = normalizeContextText(block.props.align, AI_LAYOUT_MAX_STYLE);
    if (align) {
      node.align = align;
    }
    nodes.push(node);

    for (const slotName of SITE_PAGE_GRID_SLOT_NAMES) {
      const children = block.props[slotName];
      if (!Array.isArray(children)) {
        continue;
      }
      for (const child of children) {
        visitBlock(child, nodeIndex, slotName, depth + 1);
      }
    }
  };

  for (const entry of content) {
    visitBlock(entry, null, undefined, 0);
  }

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

const parseOptionalText = (value: unknown, field: string, maxLength: number): string | null => {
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
  if (trimmed.length > maxLength) {
    throw new AiLayoutInputError(`Trường ${field} trong gợi ý vượt quá ${maxLength} ký tự.`);
  }
  if (FORBIDDEN_TEXT.test(trimmed)) {
    throw new AiLayoutInputError(
      `Trường ${field} chứa mã HTML/CSS/JS hoặc đường dẫn không được phép.`,
    );
  }
  return trimmed;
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
    subtitle: parseOptionalText(item.subtitle, "mô tả", AI_LAYOUT_MAX_SUBTITLE),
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
    if (typeof props.id === "string" && props.id.trim()) {
      const id = props.id.trim();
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
    const rawId = typeof props.id === "string" && props.id.trim() ? props.id.trim() : null;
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
    if (createdCount > 0 && reusedCount > 0) {
      summary = `Thêm ${createdCount} khối, giữ ${reusedCount} khối.`;
    } else if (createdCount > 0) {
      summary = `Thêm ${createdCount} khối.`;
    } else {
      summary = `Giữ nguyên ${reusedCount} khối.`;
    }
  } else if (action === "reorder") {
    const { sources } = collection;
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
    summary = `Sắp xếp lại ${ordered.length} khối.`;
  } else if (action === "copy") {
    const { sources } = collection;
    const allSourceById = new Map(sources.map((source) => [source.id, source]));
    const copySourceById = new Map(
      sources
        .filter((source) => isAiLayoutCopyType(source.type))
        .map((source) => [source.id, source]),
    );
    const seen = new Set<string>();
    const sectionsById = new Map<string, AiLayoutSection>();
    for (const section of response.sections) {
      if (section.id === null) {
        throw new AiLayoutInputError("Cập nhật nội dung chữ phải giữ nguyên mã khối hiện có.");
      }
      const source = copySourceById.get(section.id);
      if (!source) {
        if (allSourceById.has(section.id)) {
          throw new AiLayoutInputError(
            "Trợ lý chỉ được cập nhật nội dung chữ trên các khối được hỗ trợ (không hỗ trợ khối " +
              `"${section.type}").`,
          );
        }
        throw new AiLayoutInputError("Trợ lý trả về khối không tồn tại trong bản nháp.");
      }
      if (seen.has(section.id)) {
        throw new AiLayoutInputError("Trợ lý trả về khối bị trùng trong danh sách cập nhật.");
      }
      if (section.type !== source.type) {
        throw new AiLayoutInputError(
          "Trợ lý đã thay đổi loại khối; chỉ được phép cập nhật chữ trên khối hiện có.",
        );
      }
      seen.add(section.id);
      sectionsById.set(section.id, section);
    }

    const updatedBlocks = new Set<string>();
    // Copy keeps every section at its exact index; only the supported blocks
    // returned by the assistant have text fields replaced.
    const content = baseContent.map((raw, index) => {
      const source = sources[index];
      const section = sectionsById.get(source.id);
      if (!section || !isAiLayoutCopyType(source.type)) {
        return raw;
      }
      const mapping = COPY_FIELD_MAP[source.type];
      if (!mapping) {
        return raw;
      }
      const props = isRecord(source.block.props) ? { ...source.block.props } : {};
      let touched = false;
      const applyText = (value: string | null, propKey: string | undefined) => {
        if (!propKey || value === null) {
          return;
        }
        if (props[propKey] !== value) {
          props[propKey] = value;
          touched = true;
          updatedBlocks.add(source.id);
        }
      };
      applyText(section.title, mapping.title);
      applyText(section.subtitle, mapping.subtitle);
      applyText(section.cta, mapping.cta);
      if (!touched) {
        return raw;
      }
      return { ...source.block, props };
    });

    nextData = { ...baseData, content } as unknown as SitePageData;
    summary =
      updatedBlocks.size > 0
        ? `Cập nhật chữ ở ${updatedBlocks.size} khối.`
        : "Không có nội dung chữ nào thay đổi.";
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
    summary = "Đổi màu trang.";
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
