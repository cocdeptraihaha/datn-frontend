import {
  parseStorefrontTheme,
  themeKeys,
  type StorefrontTheme,
} from "@/page-builder/theme";
import type { SitePageData } from "@/page-builder/types";

type KitBlock = {
  type: string;
  props: Record<string, unknown>;
};

export type ThemeKitPalette = Required<StorefrontTheme>;
export type StoreThemeKitId = "minimal" | "fashion" | "modern";

export type StoreThemeKit = {
  id: StoreThemeKitId;
  name: string;
  tagline: string;
  description: string;
  palette: ThemeKitPalette;
  buildContent: (storeName: string) => KitBlock[];
};

const DEFAULT_STORE_NAME = "Cửa hàng của bạn";

export const normalizeStoreName = (storeName?: string | null): string => {
  const trimmed = (storeName ?? "").trim();
  return trimmed || DEFAULT_STORE_NAME;
};

const block = (
  id: string,
  type: string,
  props: Record<string, unknown> = {},
): KitBlock => ({
  type,
  props: { id, ...props },
});

const hero = (
  id: string,
  props: {
    eyebrow: string;
    title: string;
    description: string;
    buttonLabel: string;
    buttonHref?: string;
  },
): KitBlock =>
  block(id, "HeroSection", {
    eyebrow: props.eyebrow,
    title: props.title,
    description: props.description,
    buttonLabel: props.buttonLabel,
    buttonHref: props.buttonHref ?? "/collections/all",
    image: null,
  });

const richText = (id: string, title: string, content: string): KitBlock =>
  block(id, "RichTextSection", { title, content });

const categoryGrid = (id: string, title: string, limit = 6): KitBlock =>
  block(id, "CategoryGrid", { title, limit });

const productGrid = (
  id: string,
  title: string,
  limit = 8,
  source: "latest" | "featured" | "category" = "latest",
): KitBlock =>
  block(id, "ProductGrid", {
    title,
    source,
    categorySlug: "",
    limit,
  });

const productSearch = (id: string, title: string, placeholder: string, limit = 6): KitBlock =>
  block(id, "ProductSearch", { title, placeholder, limit });

const benefits = (
  id: string,
  title: string,
  items: Array<{ icon: string; title: string; description: string }>,
): KitBlock =>
  block(id, "BenefitsSection", {
    title,
    items: items.map((item) => ({ ...item, iconImage: null })),
  });

const faq = (id: string, title: string, items: Array<{ question: string; answer: string }>): KitBlock =>
  block(id, "FaqSection", { title, openFirst: true, items });

const grid = (
  id: string,
  preset: "halves" | "third-left" | "third-right" | "thirds" | "quarters" | "one",
  columns: Partial<Record<"column1" | "column2" | "column3" | "column4", KitBlock[]>>,
  extra: Record<string, unknown> = {},
): KitBlock =>
  block(id, "GridSection", {
    preset,
    gap: "md",
    padding: "none",
    align: "stretch",
    maxWidth: "full",
    ...extra,
    ...columns,
  });

export const themeKits: StoreThemeKit[] = [
  {
    id: "minimal",
    name: "Tối giản",
    tagline: "Thoáng · Tinh tế",
    description:
      "Bố cục thoáng với tông trung tính và điểm nhấn xanh ngọc. Phù hợp cửa hàng nhiều danh mục cần sự rõ ràng.",
    palette: {
      primary: "#0f766e",
      accent: "#b45309",
      background: "#fafaf9",
      surface: "#ffffff",
      foreground: "#0f172a",
    },
    buildContent: (rawStoreName) => {
      const storeName = normalizeStoreName(rawStoreName);
      return [
        hero("min-hero", {
          eyebrow: storeName,
          title: "Sản phẩm chọn lọc cho nhịp sống gọn nhẹ",
          description: `Khám phá những lựa chọn thiết thực tại ${storeName}, được sắp xếp rõ ràng để bạn dễ tìm và dễ mua.`,
          buttonLabel: "Xem sản phẩm",
        }),
        grid(
          "min-intro-grid",
          "halves",
          {
            column1: [
              richText(
                "min-intro",
                `Về ${storeName}`,
                "Chúng tôi ưu tiên thông tin rõ ràng, hình ảnh gọn gàng và trải nghiệm mua sắm nhẹ nhàng từ lúc chọn sản phẩm đến khi nhận hàng.",
              ),
            ],
            column2: [categoryGrid("min-categories", "Mua theo danh mục", 4)],
          },
          { maxWidth: "normal" },
        ),
        productGrid("min-products", "Sản phẩm mới", 8),
        benefits("min-benefits", "Cam kết mua sắm", [
          {
            icon: "truck",
            title: "Giao hàng theo chính sách",
            description: "Thông tin vận chuyển được nêu rõ khi đặt hàng",
          },
          {
            icon: "refresh",
            title: "Đổi trả minh bạch",
            description: "Áp dụng theo chính sách đổi trả của cửa hàng",
          },
          {
            icon: "headphones",
            title: "Hỗ trợ tư vấn",
            description: "Đồng hành cùng bạn trước và sau khi mua",
          },
        ]),
        faq("min-faq", "Câu hỏi thường gặp", [
          {
            question: `Làm sao để đặt hàng tại ${storeName}?`,
            answer: "Chọn sản phẩm, thêm vào giỏ và làm theo hướng dẫn tại trang thanh toán.",
          },
          {
            question: "Tôi có thể xem thông tin giao hàng ở đâu?",
            answer: "Thông tin vận chuyển và đổi trả được nêu trong chính sách của cửa hàng.",
          },
        ]),
      ];
    },
  },
  {
    id: "fashion",
    name: "Thời trang",
    tagline: "Tạp chí · Ấm áp",
    description:
      "Tông rượu vang ấm với bố cục tựa tạp chí: danh mục nổi bật, câu chuyện thương hiệu và bộ sưu tập sản phẩm.",
    palette: {
      primary: "#9f1239",
      accent: "#a16207",
      background: "#faf7f2",
      surface: "#ffffff",
      foreground: "#1c1917",
    },
    buildContent: (rawStoreName) => {
      const storeName = normalizeStoreName(rawStoreName);
      return [
        hero("fashion-hero", {
          eyebrow: storeName,
          title: "Phong cách được kể qua từng lựa chọn",
          description: `Bộ sưu tập được tuyển chọn tại ${storeName} cho những ngày bạn muốn thật khác biệt.`,
          buttonLabel: "Khám phá bộ sưu tập",
        }),
        categoryGrid("fashion-categories", "Danh mục thời trang", 6),
        grid(
          "fashion-story-grid",
          "third-left",
          {
            column1: [
              richText(
                "fashion-story",
                `Câu chuyện của ${storeName}`,
                "Mỗi sản phẩm được chọn lọc theo phong cách, chất liệu và cách bạn muốn thể hiện mình mỗi ngày.",
              ),
            ],
            column2: [productGrid("fashion-products", "Sản phẩm nổi bật", 8)],
          },
          { maxWidth: "wide" },
        ),
        benefits("fashion-benefits", "Trải nghiệm mua sắm", [
          {
            icon: "sparkles",
            title: "Tuyển chọn kỹ lưỡng",
            description: "Thông tin sản phẩm được trình bày rõ ràng",
          },
          {
            icon: "refresh",
            title: "Hỗ trợ đổi trả",
            description: "Theo chính sách đổi trả của cửa hàng",
          },
          {
            icon: "credit-card",
            title: "Thanh toán linh hoạt",
            description: "Chọn phương thức phù hợp khi đặt hàng",
          },
        ]),
        faq("fashion-faq", "Tư vấn chọn sản phẩm", [
          {
            question: "Làm sao chọn sản phẩm phù hợp?",
            answer: `Xem mô tả và thông số tại trang sản phẩm, hoặc liên hệ ${storeName} để được tư vấn.`,
          },
          {
            question: "Chính sách đổi trả thế nào?",
            answer: "Điều kiện đổi trả được ghi rõ trong chính sách của cửa hàng.",
          },
        ]),
      ];
    },
  },
  {
    id: "modern",
    name: "Hiện đại",
    tagline: "Nhanh · Gọn",
    description:
      "Tông xanh hiện đại với tìm kiếm nổi bật và danh mục kết hợp sản phẩm, giúp khách tìm đúng thứ cần nhanh hơn.",
    palette: {
      primary: "#1d4ed8",
      accent: "#c2410c",
      background: "#f1f5f9",
      surface: "#ffffff",
      foreground: "#0f172a",
    },
    buildContent: (rawStoreName) => {
      const storeName = normalizeStoreName(rawStoreName);
      return [
        hero("modern-hero", {
          eyebrow: storeName,
          title: "Mua sắm hiện đại, tìm đúng thứ bạn cần",
          description: `Sản phẩm và danh mục tại ${storeName} được tổ chức gọn gàng để bạn tìm nhanh hơn.`,
          buttonLabel: "Bắt đầu mua sắm",
        }),
        productSearch("modern-search", "Tìm sản phẩm", "Nhập tên sản phẩm...", 6),
        grid(
          "modern-catalog-grid",
          "halves",
          {
            column1: [categoryGrid("modern-categories", "Danh mục", 6)],
            column2: [productGrid("modern-products", "Sản phẩm mới", 6)],
          },
          { maxWidth: "wide" },
        ),
        benefits("modern-benefits", `Vì sao nên mua tại ${storeName}`, [
          {
            icon: "package",
            title: "Thông tin rõ ràng",
            description: "Mô tả sản phẩm dễ tra cứu",
          },
          {
            icon: "truck",
            title: "Giao hàng theo chính sách",
            description: "Theo dõi đơn hàng sau khi đặt",
          },
          {
            icon: "headphones",
            title: "Hỗ trợ nhanh",
            description: "Liên hệ cửa hàng khi cần tư vấn",
          },
        ]),
        faq("modern-faq", "Giải đáp nhanh", [
          {
            question: "Tìm sản phẩm như thế nào?",
            answer: "Dùng ô tìm kiếm hoặc duyệt theo danh mục ở phía trên.",
          },
          {
            question: "Đặt hàng cần lưu ý gì?",
            answer: "Kiểm tra biến thể, số lượng và thông tin nhận hàng trước khi xác nhận.",
          },
        ]),
      ];
    },
  },
];

export const getThemeKit = (id: string | null | undefined): StoreThemeKit | null =>
  themeKits.find((kit) => kit.id === id) ?? null;

export const themeKitPalette = (kit: StoreThemeKit): ThemeKitPalette => ({ ...kit.palette });

export const buildThemeKitHome = (
  kit: StoreThemeKit,
  options: { storeName?: string | null; title?: string | null } = {},
): SitePageData => {
  const storeName = normalizeStoreName(options.storeName);
  const title = (options.title ?? "").trim() || "Trang chủ";

  return {
    content: kit.buildContent(storeName),
    root: {
      props: {
        title,
        theme: themeKitPalette(kit),
      },
    },
  } as unknown as SitePageData;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const findThemeKitByTheme = (
  theme?: StorefrontTheme | null,
): StoreThemeKit | null => {
  const parsed = parseStorefrontTheme(theme);
  if (!parsed) {
    return null;
  }

  return (
    themeKits.find((kit) =>
      themeKeys.every((key) => {
        const value = parsed[key];
        return (
          typeof value === "string" &&
          value.trim().toLowerCase() === kit.palette[key].toLowerCase()
        );
      }),
    ) ?? null
  );
};

export const applyThemeKitPalette = (data: SitePageData, kit: StoreThemeKit): SitePageData => {
  const currentRoot = isRecord((data as { root?: unknown }).root)
    ? ((data as { root: Record<string, unknown> }).root)
    : {};
  const currentProps = isRecord(currentRoot.props) ? currentRoot.props : {};

  return {
    ...(data as Record<string, unknown>),
    root: {
      ...currentRoot,
      props: {
        ...currentProps,
        theme: themeKitPalette(kit),
      },
    },
  } as unknown as SitePageData;
};

export const applyThemeKitLayout = (
  data: SitePageData,
  kit: StoreThemeKit,
  options: { storeName?: string | null; title?: string | null } = {},
): SitePageData => {
  const currentRoot = isRecord((data as { root?: unknown }).root)
    ? ((data as { root: Record<string, unknown> }).root)
    : {};
  const currentProps = isRecord(currentRoot.props) ? currentRoot.props : {};
  const existingTitle =
    typeof currentProps.title === "string" && currentProps.title.trim()
      ? currentProps.title
      : options.title;

  const next = buildThemeKitHome(kit, {
    storeName: options.storeName,
    title: existingTitle,
  });
  const nextRoot = (next as { root?: unknown }).root;
  const nextProps =
    isRecord(nextRoot) && isRecord(nextRoot.props) ? nextRoot.props : {};

  return {
    content: (next as { content?: unknown }).content ?? [],
    root: {
      ...currentRoot,
      props: {
        ...currentProps,
        ...nextProps,
        ...(currentProps.storefrontBanners !== undefined
          ? { storefrontBanners: currentProps.storefrontBanners }
          : {}),
      },
    },
  } as unknown as SitePageData;
};
