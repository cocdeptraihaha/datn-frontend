import type { Config, Field } from "@puckeditor/core";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import HeroSection from "@/page-builder/components/HeroSection";
import RichTextSection from "@/page-builder/components/RichTextSection";
import ImageSection from "@/page-builder/components/ImageSection";
import ProductGrid from "@/page-builder/components/ProductGrid";
import CategoryGrid from "@/page-builder/components/CategoryGrid";
import BenefitsSection from "@/page-builder/components/BenefitsSection";
import ProductSearch from "@/page-builder/components/ProductSearch";
import FaqSection from "@/page-builder/components/FaqSection";
import ImageGallery from "@/page-builder/components/ImageGallery";
import PromoBanner from "@/page-builder/components/PromoBanner";
import CampaignBanner from "@/page-builder/components/CampaignBanner";
import SplitHeroSection from "@/page-builder/components/SplitHeroSection";
import CategoryShowcase from "@/page-builder/components/CategoryShowcase";
import IconCard from "@/page-builder/components/IconCard";
import GridSection, { type GridSectionRenderProps } from "@/page-builder/components/GridSection";
import ProductGallery from "@/page-builder/components/ProductGallery";
import ProductHeading from "@/page-builder/components/ProductHeading";
import ProductPrice from "@/page-builder/components/ProductPrice";
import ProductVariants from "@/page-builder/components/ProductVariants";
import ProductPurchase from "@/page-builder/components/ProductPurchase";
import ProductDescription from "@/page-builder/components/ProductDescription";
import ProductSpecs from "@/page-builder/components/ProductSpecs";
import ProductReviews from "@/page-builder/components/ProductReviews";
import ProductRelated from "@/page-builder/components/ProductRelated";
import CollectionListing from "@/page-builder/components/CollectionListing";
import { iconPresetOptions } from "@/page-builder/components/IconGlyph";
import { activeColumnCount, gridStickyColumnOptions } from "@/page-builder/components/grid-layout";
import { blockStyleDefaults, blockStyleFields } from "@/page-builder/components/block-style";
import { headingTypographyDefaults, headingTypographyFields, textTypographyDefaults, textTypographyFields } from "@/page-builder/components/text-typography";
import IconImageField from "@/page-builder/fields/iconImageField";
import ThemeField from "@/page-builder/fields/themeField";
import ImageListField from "@/page-builder/fields/imageListField";
import StorefrontBannersField from "@/page-builder/fields/storefrontBannersField";
import ProductSpecRowsField from "@/page-builder/fields/productSpecRowsField";
import { extraEditorComponents } from "@/page-builder/extra/config";
import { extraBlockNames, type ExtraProps } from "@/page-builder/extra/types";
import type { StorefrontTheme } from "@/page-builder/theme";
import type {
  BenefitsProps,
  CampaignBannerProps,
  CampaignSlide,
  CategoryGridProps,
  CategoryShowcaseItem,
  CategoryShowcaseProps,
  CollectionListingProps,
  FaqSectionProps,
  SplitHeroSectionProps,
  GridColumnSpan,
  GridSectionProps,
  HeroProps,
  IconCardProps,
  ImageGalleryProps,
  ImageSectionProps,
  MediaValue,
  ProductDescriptionProps,
  ProductGalleryProps,
  ProductGridProps,
  ProductHeadingProps,
  ProductPriceProps,
  ProductPurchaseProps,
  ProductRelatedProps,
  ProductReviewsProps,
  ProductSearchProps,
  ProductSpecsProps,
  ProductVariantsProps,
  PromoBannerProps,
  RichTextProps,
  SitePageProps,
  SitePageRootProps,
} from "@/page-builder/types";

type MediaRow = {
  id: number;
  label: string;
  url: string;
  alt_text?: string | null;
  mime_type?: string | null;
  path?: string | null;
};

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
export const mediaField = {
  type: "external" as const,
  label: "Ảnh từ thư viện",
  placeholder: "Chọn ảnh JPEG, PNG hoặc WebP",
  showSearch: true,
  fetchList: async ({ query }: { query: string }) => {
    const res = await api.get("/admin/media", {
      params: { per_page: 100, search: query || undefined },
    });
    const rows: MediaRow[] = unwrapList<MediaRow>(res.data);

    return rows
      .filter((row) => IMAGE_MIME_TYPES.has(row.mime_type ?? ""))
      .map((row) => ({
        id: row.id,
        label: row.alt_text || row.path || `Media #${row.id}`,
        url: row.url,
        alt_text: row.alt_text,
        mime_type: row.mime_type,
      }));
  },
  mapProp: (item: MediaRow) => ({
    mediaId: item.id,
    alt: item.alt_text ?? undefined,
    media: {
      url: item.url,
      alt_text: item.alt_text,
      mime_type: item.mime_type,
    },
  }),
  getItemSummary: (item: { alt?: string; media?: { url?: string } } | null) =>
    item?.alt || item?.media?.url || "Ảnh đã chọn",
};

const iconImageField: Field<MediaValue | null | undefined> = {
  type: "custom",
  label: "Ảnh icon (tùy chọn)",
  render: (props) => (
    <IconImageField
      value={props.value ?? null}
      onChange={(value) => props.onChange(value)}
      readOnly={props.readOnly}
    />
  ),
};

const themeField: Field<SitePageRootProps["theme"]> = {
  type: "custom",
  label: "Màu cửa hàng",
  render: (props) => (
    <ThemeField
      value={(props.value as StorefrontTheme | undefined) ?? null}
      onChange={(value) => props.onChange(value as SitePageRootProps["theme"])}
      readOnly={props.readOnly}
    />
  ),
};

const storefrontBannersField: Field<SitePageRootProps["storefrontBanners"]> = {
  type: "custom",
  label: "Banner cửa hàng",
  render: (props) => (
    <StorefrontBannersField
      value={props.value ?? []}
      onChange={(value) => props.onChange(value)}
      readOnly={props.readOnly}
    />
  ),
};

// Existing saved spans stay declared as a plain object so Puck never treats
// spans.column1 as a slot while walking props. Widths are edited directly on
// the grid canvas (count + draggable dividers), so the field is hidden from
// the sidebar through GridSection.resolveFields below.
const gridSpanNumbers: Field<number> = { type: "number" };
const gridColumnSpanStructure: Field<GridColumnSpan> = {
  type: "object",
  objectFields: {
    mobile: { ...gridSpanNumbers, label: "Điện thoại" },
    tablet: { ...gridSpanNumbers, label: "Máy tính bảng" },
    desktop: { ...gridSpanNumbers, label: "Máy tính" },
  },
};

const gridSpansField: Field<NonNullable<GridSectionProps["spans"]>> = {
  type: "object",
  label: "Độ rộng cột",
  objectFields: {
    column1: { ...gridColumnSpanStructure, label: "Cột 1" },
    column2: { ...gridColumnSpanStructure, label: "Cột 2" },
    column3: { ...gridColumnSpanStructure, label: "Cột 3" },
    column4: { ...gridColumnSpanStructure, label: "Cột 4" },
  },
};

const imageListField: Field<MediaValue[]> = {
  type: "custom",
  label: "Danh sách ảnh",
  render: (props) => (
    <ImageListField
      value={props.value ?? []}
      onChange={(value) => props.onChange(value)}
      readOnly={props.readOnly}
    />
  ),
};

const gridSlotField = (label: string) => ({
  type: "slot" as const,
  label,
  disallow: ["GridSection"],
});

const productSpecRowsField: Field<ProductSpecsProps["rows"]> = {
  type: "custom",
  label: "Thứ tự & ẩn dòng thông số",
  render: (props) => (
    <ProductSpecRowsField
      value={props.value ?? []}
      onChange={(value) => props.onChange(value)}
      readOnly={props.readOnly}
    />
  ),
};

const yesNoOptions = [
  { label: "Có", value: true },
  { label: "Không", value: false },
];

type SitePageConfigProps = SitePageProps & ExtraProps;

export const puckConfig: Config<SitePageConfigProps, SitePageRootProps> = {
  categories: {
    layout: {
      title: "Lưới bố cục",
      components: ["GridSection"],
    },
    banner: {
      title: "Banner",
      components: ["HeroSection", "SplitHeroSection", "PromoBanner", "CampaignBanner"],
    },
    content: {
      title: "Nội dung",
      components: ["RichTextSection", "ImageSection", "ImageGallery"],
    },
    catalog: {
      title: "Sản phẩm & danh mục",
      components: ["ProductGrid", "CategoryGrid", "CategoryShowcase", "ProductSearch"],
    },
    product: {
      title: "Bố cục sản phẩm",
      components: [
        "ProductGallery",
        "ProductHeading",
        "ProductPrice",
        "ProductVariants",
        "ProductPurchase",
        "ProductDescription",
        "ProductSpecs",
        "ProductReviews",
        "ProductRelated",
      ],
    },
    collection: {
      title: "Bố cục danh mục",
      components: ["CollectionListing"],
    },
    blocks: {
      title: "Khối bổ trợ",
      components: ["BenefitsSection", "IconCard", "FaqSection"],
    },
    extra: {
      title: "Nội dung mở rộng",
      components: (extraBlockNames ?? []) as (keyof SitePageConfigProps)[],
    },
  },
  components: {
    ...(extraEditorComponents as unknown as Config<SitePageConfigProps, SitePageRootProps>["components"]),
    HeroSection: {
      label: "Hero",
      fields: {
        eyebrow: { type: "text", label: "Nhãn nhỏ" },
        title: { type: "text", label: "Tiêu đề" },
        description: { type: "textarea", label: "Mô tả" },
        buttonLabel: { type: "text", label: "Nhãn nút" },
        buttonHref: { type: "text", label: "Liên kết nút" },
        image: mediaField,
        ...textTypographyFields,
      },
      defaultProps: {
        ...textTypographyDefaults("h1"),
        eyebrow: "Bộ sưu tập mới",
        title: "Phong cách của riêng bạn",
        description: "Khám phá các sản phẩm mới nhất tại cửa hàng.",
        buttonLabel: "Xem sản phẩm",
        buttonHref: "/collections/all",
        image: null,
      },
      render: (props: HeroProps) => <HeroSection {...props} />,
    },
    RichTextSection: {
      label: "Văn bản",
      fields: {
        title: { type: "text", label: "Tiêu đề" },
        content: { type: "textarea", label: "Nội dung" },
        ...textTypographyFields,
      },
      defaultProps: {
        ...textTypographyDefaults("h2"),
        title: "Giới thiệu",
        content: "Nội dung trang.",
      },
      render: (props: RichTextProps) => <RichTextSection {...props} />,
    },
    ImageSection: {
      label: "Ảnh",
      fields: {
        image: mediaField,
        caption: { type: "text", label: "Chú thích" },
      },
      defaultProps: {
        image: null,
        caption: "",
      },
      render: (props: ImageSectionProps) => <ImageSection {...props} />,
    },
    ProductGrid: {
      label: "Lưới sản phẩm",
      fields: {
        title: { type: "text", label: "Tiêu đề" },
        source: {
          type: "select",
          label: "Nguồn sản phẩm",
          options: [
            { label: "Mới nhất", value: "latest" },
            { label: "Nổi bật", value: "featured" },
            { label: "Theo danh mục", value: "category" },
          ],
        },
        categorySlug: { type: "text", label: "Slug danh mục (nếu chọn theo danh mục)" },
        limit: { type: "number", label: "Số sản phẩm", min: 1, max: 24 },
      },
      defaultProps: {
        title: "Sản phẩm nổi bật",
        source: "latest",
        categorySlug: "",
        limit: 8,
      },
      render: (props: ProductGridProps) => <ProductGrid {...props} />,
    },
    CategoryGrid: {
      label: "Lưới danh mục",
      fields: {
        title: { type: "text", label: "Tiêu đề" },
        limit: { type: "number", label: "Số danh mục", min: 1, max: 24 },
      },
      defaultProps: {
        title: "Danh mục sản phẩm",
        limit: 6,
      },
      render: (props: CategoryGridProps) => <CategoryGrid {...props} />,
    },
    BenefitsSection: {
      label: "Cam kết / lợi ích",
      fields: {
        title: { type: "text", label: "Tiêu đề" },
        items: {
          type: "array",
          label: "Các mục",
          arrayFields: {
            icon: { type: "select", label: "Biểu tượng", options: iconPresetOptions },
            iconImage: iconImageField,
            title: { type: "text", label: "Tiêu đề mục" },
            description: { type: "text", label: "Mô tả mục" },
          },
          defaultItemProps: {
            icon: "sparkles",
            iconImage: null,
            title: "Lợi ích",
            description: "",
          },
          getItemSummary: (item: BenefitsProps["items"][number]) => item.title || "Mục",
        },
      },
      defaultProps: {
        title: "Vì sao chọn chúng tôi",
        items: [
          { icon: "truck", title: "Giao hàng nhanh", description: "Toàn quốc 2-3 ngày" },
          { icon: "shield", title: "Chính hãng 100%", description: "Bảo hành đầy đủ" },
        ],
      },
      render: (props: BenefitsProps) => <BenefitsSection {...props} />,
    },
    ProductSearch: {
      label: "Tìm kiếm sản phẩm",
      fields: {
        title: { type: "text", label: "Tiêu đề" },
        placeholder: { type: "text", label: "Gợi ý trong ô tìm" },
        limit: { type: "number", label: "Số kết quả", min: 1, max: 24 },
      },
      defaultProps: {
        title: "Tìm sản phẩm",
        placeholder: "Nhập tên sản phẩm...",
        limit: 6,
      },
      render: (props: ProductSearchProps) => <ProductSearch {...props} />,
    },
    FaqSection: {
      label: "FAQ / Câu hỏi thường gặp",
      fields: {
        title: { type: "text", label: "Tiêu đề" },
        openFirst: {
          type: "select",
          label: "Mở sẵn mục đầu tiên",
          options: [
            { label: "Có", value: true },
            { label: "Không", value: false },
          ],
        },
        items: {
          type: "array",
          label: "Câu hỏi",
          arrayFields: {
            question: { type: "text", label: "Câu hỏi" },
            answer: { type: "textarea", label: "Trả lời" },
          },
          defaultItemProps: {
            question: "Câu hỏi mới",
            answer: "Nội dung trả lời.",
          },
          getItemSummary: (item: FaqSectionProps["items"][number]) => item.question || "Câu hỏi",
        },
      },
      defaultProps: {
        title: "Câu hỏi thường gặp",
        openFirst: true,
        items: [
          { question: "Thời gian giao hàng?", answer: "Từ 2-3 ngày làm việc toàn quốc." },
          { question: "Chính sách đổi trả?", answer: "Đổi trả trong 7 ngày nếu sản phẩm lỗi." },
        ],
      },
      render: (props: FaqSectionProps) => <FaqSection {...props} />,
    },
    ImageGallery: {
      label: "Thư viện ảnh",
      fields: {
        title: { type: "text", label: "Tiêu đề" },
        layout: {
          type: "select",
          label: "Bố cục",
          options: [
            { label: "Lưới đều", value: "grid" },
            { label: "Ảnh nổi bật", value: "featured" },
          ],
        },
        ratio: {
          type: "select",
          label: "Tỷ lệ ảnh",
          options: [
            { label: "Vuông", value: "square" },
            { label: "Dọc", value: "portrait" },
            { label: "Ngang", value: "landscape" },
          ],
        },
        images: imageListField,
      },
      defaultProps: {
        title: "Bộ sưu tập",
        layout: "grid",
        ratio: "square",
        images: [],
      },
      render: (props: ImageGalleryProps) => <ImageGallery {...props} />,
    },
    PromoBanner: {
      label: "Banner hành động",
      fields: {
        title: { type: "text", label: "Tiêu đề" },
        description: { type: "textarea", label: "Mô tả" },
        buttonLabel: { type: "text", label: "Nhãn nút" },
        buttonHref: { type: "text", label: "Liên kết (nội bộ hoặc https://)" },
        image: mediaField,
        align: {
          type: "select",
          label: "Căn nội dung",
          options: [
            { label: "Trái", value: "left" },
            { label: "Giữa", value: "center" },
            { label: "Phải", value: "right" },
          ],
        },
        ...headingTypographyFields,
        bodySize: textTypographyFields.bodySize,
        bodyWeight: textTypographyFields.bodyWeight,
      },
      defaultProps: {
        ...headingTypographyDefaults("h2"),
        bodySize: "auto",
        bodyWeight: "auto",
        title: "Ưu đãi đặc biệt",
        description: "Khám phá bộ sưu tập mới của chúng tôi.",
        buttonLabel: "Xem ngay",
        buttonHref: "/collections/all",
        image: null,
        align: "left",
      },
      render: (props: PromoBannerProps) => <PromoBanner {...props} />,
    },
    CampaignBanner: {
      label: "Banner chiến dịch",
      fields: {
        layout: {
          type: "select",
          label: "Bố cục",
          options: [
            { label: "Inline", value: "inline" },
            { label: "Hero", value: "hero" },
          ],
        },
        align: {
          type: "select",
          label: "Căn nội dung",
          options: [
            { label: "Trái", value: "left" },
            { label: "Giữa", value: "center" },
            { label: "Phải", value: "right" },
          ],
        },
        ratio: {
          type: "select",
          label: "Tỷ lệ ảnh",
          options: [
            { label: "Tự động", value: "auto" },
            { label: "Vuông", value: "square" },
            { label: "Dọc", value: "portrait" },
            { label: "Ngang", value: "landscape" },
          ],
        },
        slides: {
          type: "array",
          label: "Slide",
          arrayFields: {
            preset: {
              type: "select",
              label: "Preset",
              options: [
                { label: "Giảm giá", value: "discount" },
                { label: "Mới", value: "new" },
                { label: "Bán chạy", value: "bestseller" },
                { label: "Uy tín", value: "trust" },
                { label: "Mùa vụ", value: "seasonal" },
              ],
            },
            eyebrow: { type: "text", label: "Nhãn nhỏ" },
            title: { type: "text", label: "Tiêu đề" },
            description: { type: "textarea", label: "Mô tả" },
            ctaLabel: { type: "text", label: "Nhãn CTA" },
            ctaHref: { type: "text", label: "Liên kết CTA (nội bộ hoặc https://)" },
            desktopImage: mediaField,
            mobileImage: mediaField,
          },
          defaultItemProps: {
            preset: "discount",
            eyebrow: "",
            title: "",
            description: "",
            ctaLabel: "",
            ctaHref: "",
            desktopImage: null,
            mobileImage: null,
          },
          getItemSummary: (item: CampaignSlide) => item.title || "Slide",
        },
      },
      defaultProps: {
        layout: "inline",
        align: "left",
        ratio: "auto",
        slides: [
          {
            id: "preset-discount",
            preset: "discount",
            eyebrow: "Giảm giá",
            title: "Ưu đãi đến 50%",
            description: "Săn deal cuối tuần trước khi hết hàng.",
            ctaLabel: "Mua ngay",
            ctaHref: "/collections/sale",
            desktopImage: null,
            mobileImage: null,
          },
        ],
      },
      resolveData: (data, { trigger, lastData }) => {
        if (trigger !== "insert" && trigger !== "replace") {
          return data;
        }

        const defaultsByPreset: Record<string, Partial<CampaignSlide>> = {
          discount: { eyebrow: "Giảm giá", title: "Ưu đãi đến 50%", description: "Săn deal cuối tuần trước khi hết hàng.", ctaLabel: "Mua ngay", ctaHref: "/collections/sale" },
          new: { eyebrow: "Mới ra mắt", title: "Bộ sưu tập mới", description: "Khám phá xu hướng mới nhất vừa cập bến.", ctaLabel: "Khám phá", ctaHref: "/collections/new" },
          bestseller: { eyebrow: "Bán chạy", title: "Top sản phẩm được yêu thích", description: "Khách hàng đánh giá cao và mua nhiều nhất.", ctaLabel: "Xem ngay", ctaHref: "/collections/best-sellers" },
          trust: { eyebrow: "Yên tâm mua sắm", title: "Chính hãng 100%", description: "Cam kết chất lượng và bảo hành đầy đủ.", ctaLabel: "Tìm hiểu", ctaHref: "/about" },
          seasonal: { eyebrow: "Mùa này", title: "Gợi ý theo mùa", description: "Chọn sản phẩm phù hợp với thời tiết hiện tại.", ctaLabel: "Khám phá", ctaHref: "/collections/seasonal" },
        };

        const lastSlides = (lastData?.props?.slides ?? []) as CampaignSlide[];
        const lastById = new Map(lastSlides.map((s, index) => [s.id ?? `slide-${index}`, s]));

        const seeded = (data.props.slides ?? []).map((slide, index) => {
          const preset = slide.preset || "discount";
          const defaults = defaultsByPreset[preset];
          if (!defaults) return slide;

          const previous = lastById.get(slide.id ?? `slide-${index}`);
          const previousPreset = previous?.preset || "discount";
          const previousDefaults = defaultsByPreset[previousPreset] ?? {};
          const isNew = trigger === "insert" && !previous;
          const presetChanged = previousPreset !== preset;

          if (!isNew && !presetChanged) {
            return slide;
          }

          const next = { ...slide };
          (Object.keys(defaults) as Array<keyof CampaignSlide>).forEach((key) => {
            if (key === "desktopImage" || key === "mobileImage") return;
            const current = slide[key as keyof CampaignSlide];
            const previousDefault = previousDefaults[key as keyof CampaignSlide];

            if (isNew) {
              if (!current) {
                (next as Record<string, unknown>)[key as string] = defaults[key as keyof CampaignSlide];
              }
            } else if (presetChanged) {
              if (!current || current === previousDefault) {
                (next as Record<string, unknown>)[key as string] = defaults[key as keyof CampaignSlide];
              }
            }
          });

          return next as CampaignSlide;
        });

        return { props: { ...data.props, slides: seeded } };
      },
      render: (props: CampaignBannerProps) => <CampaignBanner {...props} />,
    },
    SplitHeroSection: {
      label: "Hero ảnh lớn",
      fields: {
        eyebrow: { type: "text", label: "Nhãn nhỏ" },
        title: { type: "textarea", label: "Tiêu đề (xuống dòng để ngắt dòng)" },
        description: { type: "textarea", label: "Mô tả" },
        buttonLabel: { type: "text", label: "Nhãn nút" },
        buttonHref: { type: "text", label: "Liên kết nút (nội bộ hoặc https://)" },
        image: mediaField,
        imagePosition: {
          type: "select",
          label: "Vị trí ảnh",
          options: [
            { label: "Bên phải", value: "right" },
            { label: "Bên trái", value: "left" },
          ],
        },
        imageRatio: {
          type: "select",
          label: "Tỷ lệ ảnh",
          options: [
            { label: "Dọc 3:4", value: "portrait" },
            { label: "Vuông", value: "square" },
            { label: "Ngang 4:3", value: "landscape" },
          ],
        },
        objectPosition: {
          type: "text",
          label: "Vị trí cắt ảnh (object-position, ví dụ: center 25%)",
        },
        ...textTypographyFields,
      },
      defaultProps: {
        ...textTypographyDefaults("h1"),
        eyebrow: "Bộ sưu tập mới",
        title: "Phong cách của riêng bạn",
        description: "Mô tả ngắn về bộ sưu tập của cửa hàng.",
        buttonLabel: "Khám phá ngay",
        buttonHref: "/collections/all",
        image: null,
        imagePosition: "right",
        imageRatio: "portrait",
        objectPosition: "center 30%",
      },
      render: (props: SplitHeroSectionProps) => <SplitHeroSection {...props} />,
    },
    CategoryShowcase: {
      label: "Danh mục chọn tay",
      fields: {
        eyebrow: { type: "text", label: "Nhãn nhỏ" },
        title: { type: "text", label: "Tiêu đề" },
        items: {
          type: "array",
          label: "Danh mục",
          arrayFields: {
            title: { type: "text", label: "Tên danh mục" },
            href: { type: "text", label: "Liên kết (nội bộ hoặc https://)" },
            image: mediaField,
          },
          defaultItemProps: {
            title: "Danh mục",
            href: "/collections/all",
            image: null,
          },
          getItemSummary: (item: CategoryShowcaseItem) => item.title || "Danh mục",
        },
      },
      defaultProps: {
        eyebrow: "Mua theo nhóm",
        title: "Danh mục nổi bật",
        items: [],
      },
      render: (props: CategoryShowcaseProps) => <CategoryShowcase {...props} />,
    },
    IconCard: {
      label: "Thẻ icon",
      fields: {
        icon: { type: "select", label: "Biểu tượng", options: iconPresetOptions },
        iconImage: iconImageField,
        title: { type: "text", label: "Tiêu đề" },
        description: { type: "textarea", label: "Mô tả" },
        href: { type: "text", label: "Liên kết (tùy chọn)" },
      },
      defaultProps: {
        icon: "star",
        iconImage: null,
        title: "Điểm nổi bật",
        description: "Mô tả ngắn cho thẻ.",
        href: "",
      },
      render: (props: IconCardProps) => <IconCard {...props} />,
    },
    ProductGallery: {
      label: "Thư viện ảnh sản phẩm",
      fields: {
        ...blockStyleFields,
        title: { type: "text", label: "Tiêu đề" },
        layout: {
          type: "select",
          label: "Bố cục",
          options: [
            { label: "Ảnh chính & ảnh nhỏ", value: "carousel" },
            { label: "Lưới ảnh", value: "grid" },
            { label: "Ảnh xếp dọc", value: "stacked" },
          ],
        },
        aspectRatio: {
          type: "select",
          label: "Tỷ lệ ảnh",
          options: [
            { label: "Vuông", value: "square" },
            { label: "Dọc", value: "portrait" },
            { label: "Ngang", value: "landscape" },
            { label: "Tự động", value: "auto" },
          ],
        },
        showThumbnails: { type: "select", label: "Hiện ảnh nhỏ", options: yesNoOptions },
        showZoom: { type: "select", label: "Hiệu ứng phóng nhẹ khi rê chuột", options: yesNoOptions },
      },
      defaultProps: {
        ...blockStyleDefaults(),
        title: "",
        layout: "carousel",
        aspectRatio: "square",
        showThumbnails: true,
        showZoom: false,
      },
      render: (props: ProductGalleryProps) => <ProductGallery {...props} />,
    },
    ProductHeading: {
      label: "Tiêu đề sản phẩm",
      fields: {
        eyebrow: { type: "text", label: "Nhãn nhỏ phía trên" },
        showBrand: { type: "select", label: "Hiện thương hiệu", options: yesNoOptions },
        showRating: { type: "select", label: "Hiện danh mục / đánh dấu", options: yesNoOptions },
        showSku: { type: "select", label: "Hiện mã SKU", options: yesNoOptions },
        ...headingTypographyFields,
        ...blockStyleFields,
      },
      defaultProps: {
        ...blockStyleDefaults(),
        eyebrow: "",
        alignment: "left",
        ...headingTypographyDefaults("h1"),
        showBrand: true,
        showRating: true,
        showSku: false,
      },
      render: (props: ProductHeadingProps) => <ProductHeading {...props} />,
    },
    ProductPrice: {
      label: "Giá sản phẩm",
      fields: {
        ...blockStyleFields,
        showCompareAt: { type: "select", label: "Hiện giá so sánh", options: yesNoOptions },
        showDiscountBadge: { type: "select", label: "Hiện nhãn phần trăm giảm", options: yesNoOptions },
        showTaxNote: { type: "select", label: "Hiện ghi chú giá", options: yesNoOptions },
      },
      defaultProps: {
        ...blockStyleDefaults(),
        alignment: "left",
        showCompareAt: true,
        showDiscountBadge: true,
        showTaxNote: false,
      },
      render: (props: ProductPriceProps) => <ProductPrice {...props} />,
    },
    ProductVariants: {
      label: "Chọn biến thể",
      fields: {
        ...blockStyleFields,
        title: { type: "text", label: "Nhãn nhóm lựa chọn" },
        selectorStyle: {
          type: "select",
          label: "Kiểu chọn",
          options: [
            { label: "Nút bấm", value: "buttons" },
            { label: "Danh sách thả xuống", value: "dropdown" },
          ],
        },
        showStock: { type: "select", label: "Hiện tồn kho", options: yesNoOptions },
        showLabels: { type: "select", label: "Hiện nhãn thuộc tính", options: yesNoOptions },
      },
      defaultProps: {
        ...blockStyleDefaults(),
        title: "Phân loại",
        selectorStyle: "buttons",
        showStock: true,
        showLabels: true,
      },
      render: (props: ProductVariantsProps) => <ProductVariants {...props} />,
    },
    ProductPurchase: {
      label: "Mua hàng",
      fields: {
        ...blockStyleFields,
        ctaLabel: { type: "text", label: "Nhãn thêm vào giỏ" },
        buyNowLabel: { type: "text", label: "Nhãn mua ngay" },
        note: { type: "textarea", label: "Ghi chú dưới nút" },
        showQuantity: { type: "select", label: "Hiện chọn số lượng", options: yesNoOptions },
        showAddToCart: { type: "select", label: "Hiện nút thêm vào giỏ", options: yesNoOptions },
        showBuyNow: { type: "select", label: "Hiện nút mua ngay", options: yesNoOptions },
        stickyMobile: { type: "select", label: "Ghim thanh mua hàng trên điện thoại", options: yesNoOptions },
      },
      defaultProps: {
        ...blockStyleDefaults(),
        ctaLabel: "Thêm vào giỏ",
        buyNowLabel: "Mua ngay",
        note: "",
        showQuantity: true,
        showAddToCart: true,
        showBuyNow: true,
        stickyMobile: false,
      },
      render: (props: ProductPurchaseProps) => <ProductPurchase {...props} />,
    },
    ProductDescription: {
      label: "Mô tả sản phẩm",
      fields: {
        ...blockStyleFields,
        title: { type: "text", label: "Tiêu đề" },
        maxLines: { type: "number", label: "Số dòng rút gọn", min: 1, max: 100 },
        collapsible: { type: "select", label: "Cho phép thu gọn", options: yesNoOptions },
        defaultExpanded: { type: "select", label: "Mở rộng mặc định", options: yesNoOptions },
      },
      defaultProps: {
        ...blockStyleDefaults(),
        title: "Mô tả sản phẩm",
        maxLines: 6,
        collapsible: false,
        defaultExpanded: true,
      },
      render: (props: ProductDescriptionProps) => <ProductDescription {...props} />,
    },
    ProductSpecs: {
      label: "Thông số kỹ thuật",
      fields: {
        ...blockStyleFields,
        title: { type: "text", label: "Tiêu đề" },
        mode: {
          type: "select",
          label: "Chế độ hiển thị",
          options: [
            { label: "Phân nhóm", value: "grouped" },
            { label: "Thẻ tab", value: "tabs" },
            { label: "Xếp gọn", value: "accordion" },
            { label: "Thẻ nổi bật", value: "highlights" },
          ],
        },
        emptyText: { type: "textarea", label: "Văn bản khi chưa có thông số" },
        rows: productSpecRowsField,
      },
      defaultProps: {
        ...blockStyleDefaults(),
        title: "Thông số kỹ thuật",
        mode: "grouped",
        emptyText: "Chưa có thông số kỹ thuật cho sản phẩm này.",
        rows: [],
      },
      render: (props: ProductSpecsProps) => <ProductSpecs {...props} />,
    },
    ProductReviews: {
      label: "Đánh giá sản phẩm",
      fields: {
        ...blockStyleFields,
        title: { type: "text", label: "Tiêu đề" },
        limit: { type: "number", label: "Số đánh giá hiển thị", min: 1, max: 50 },
        showSummary: { type: "select", label: "Hiện điểm trung bình", options: yesNoOptions },
        showForm: { type: "select", label: "Cho phép viết đánh giá", options: yesNoOptions },
      },
      defaultProps: {
        ...blockStyleDefaults(),
        title: "Đánh giá sản phẩm",
        limit: 10,
        showSummary: true,
        showForm: true,
      },
      render: (props: ProductReviewsProps) => <ProductReviews {...props} />,
    },
    ProductRelated: {
      label: "Sản phẩm liên quan",
      fields: {
        ...blockStyleFields,
        title: { type: "text", label: "Tiêu đề" },
        source: {
          type: "select",
          label: "Nguồn sản phẩm",
          options: [
            { label: "AI gợi ý", value: "semantic" },
            { label: "Liên quan theo danh mục", value: "related" },
            { label: "Cùng danh mục", value: "same_category" },
            { label: "Mới nhất", value: "latest" },
          ],
        },
        limit: { type: "number", label: "Số sản phẩm", min: 1, max: 24 },
        columns: { type: "number", label: "Số cột", min: 1, max: 4 },
        showPrice: { type: "select", label: "Hiện giá", options: yesNoOptions },
      },
      defaultProps: {
        ...blockStyleDefaults(),
        title: "Sản phẩm liên quan",
        source: "semantic",
        limit: 8,
        columns: 4,
        showPrice: true,
      },
      render: (props: ProductRelatedProps) => <ProductRelated {...props} />,
    },
    CollectionListing: {
      label: "Danh sách bộ sưu tập",
      fields: {
        title: { type: "text", label: "Tiêu đề (để trống dùng tên danh mục)" },
        emptyMessage: { type: "textarea", label: "Thông báo khi chưa có sản phẩm" },
        sort: {
          type: "select",
          label: "Sắp xếp mặc định",
          options: [
            { label: "Mới nhất", value: "latest" },
            { label: "Giá tăng dần", value: "price_asc" },
            { label: "Giá giảm dần", value: "price_desc" },
            { label: "Tên A-Z", value: "name" },
          ],
        },
        limit: { type: "number", label: "Số sản phẩm mỗi trang", min: 1, max: 48 },
        columns: { type: "number", label: "Số cột", min: 1, max: 4 },
        showFilters: { type: "select", label: "Hiện danh mục bên trái", options: yesNoOptions },
        showSort: { type: "select", label: "Hiện sắp xếp", options: yesNoOptions },
        showPagination: { type: "select", label: "Hiện phân trang", options: yesNoOptions },
      },
      defaultProps: {
        title: "",
        emptyMessage: "Chưa có sản phẩm nào",
        sort: "latest",
        limit: 24,
        columns: 4,
        showFilters: true,
        showSort: true,
        showPagination: false,
      },
      render: (props: CollectionListingProps) => <CollectionListing {...props} />,
    },
    GridSection: {
      label: "Lưới bố cục nhiều cột",
      fields: {
        gap: {
          type: "select",
          label: "Khoảng cách",
          options: [
            { label: "Không", value: "none" },
            { label: "Nhỏ", value: "sm" },
            { label: "Vừa", value: "md" },
            { label: "Lớn", value: "lg" },
          ],
        },
        padding: {
          type: "select",
          label: "Khoảng đệm",
          options: [
            { label: "Không", value: "none" },
            { label: "Nhỏ", value: "sm" },
            { label: "Vừa", value: "md" },
            { label: "Lớn", value: "lg" },
          ],
        },
        align: {
          type: "select",
          label: "Căn dọc",
          options: [
            { label: "Đầu", value: "start" },
            { label: "Giữa", value: "center" },
            { label: "Cuối", value: "end" },
            { label: "Kéo dãn", value: "stretch" },
          ],
        },
        maxWidth: {
          type: "select",
          label: "Độ rộng vùng nội dung",
          options: [
            { label: "Toàn chiều rộng", value: "full" },
            { label: "Rộng", value: "wide" },
            { label: "Vừa", value: "normal" },
            { label: "Hẹp", value: "narrow" },
          ],
        },
        spans: gridSpansField,
        stickyColumn: {
          type: "select",
          label: "Ghim cột trên máy tính",
          options: gridStickyColumnOptions,
        },
        column1: gridSlotField("Cột 1"),
        column2: gridSlotField("Cột 2"),
        column3: gridSlotField("Cột 3"),
        column4: gridSlotField("Cột 4"),
      },
      resolveFields: (_data, { fields }) => {
        const visibleFields = { ...fields };
        delete visibleFields.spans;

        return visibleFields;
      },
      defaultProps: {
        preset: "halves",
        gap: "md",
        padding: "none",
        align: "stretch",
        maxWidth: "full",
        column1: [],
        column2: [],
        column3: [],
        column4: [],
      },
      resolveData: (data) => {
        const props = data.props as GridSectionProps;
        const activeColumns = activeColumnCount(props.preset, props);

        return { props: { ...props, activeColumns } };
      },
      render: (props) => <GridSection {...(props as unknown as GridSectionRenderProps)} />,
    },
  },
  root: {
    fields: {
      title: { type: "text", label: "Tiêu đề trang" },
      theme: themeField,
    },
    defaultProps: {
      title: "Trang",
    },
    resolveFields: (_data, { metadata }) => {
      const slug = (metadata as { pageSlug?: string } | undefined)?.pageSlug;

      if (slug && slug !== "home") {
        return { title: { type: "text", label: "Tiêu đề trang" }, theme: undefined, storefrontBanners: undefined };
      }

      return {
        title: { type: "text", label: "Tiêu đề trang" },
        theme: themeField,
        storefrontBanners: storefrontBannersField,
      };
    },
  },
};

export type PuckEditorPage = "home" | "product" | "collection" | "custom";

/** Page-sensitive insertion palette; keep every component registered for legacy drafts. */
export const getPuckBlockTypesForPage = (page: PuckEditorPage): (keyof SitePageConfigProps)[] =>
  Object.entries(puckConfig.categories ?? {}).flatMap(([key, category]) =>
    (key === "product" && page !== "product") || (key === "collection" && page !== "collection")
      ? []
      : category.components ?? [],
  );

const gridSlotKeys = ["column1", "column2", "column3", "column4"] as const;

/** Do not let duplicating a legacy grid indirectly create a forbidden new block. */
const containsUnavailableGridChild = (
  props: Record<string, unknown>,
  allowed: ReadonlySet<string>,
): boolean =>
  gridSlotKeys.some((key) => {
    const children = props[key];
    return Array.isArray(children) && children.some((child: unknown) => {
      if (!child || typeof child !== "object") return false;
      const node = child as { type?: unknown; props?: Record<string, unknown> };
      return typeof node.type === "string" &&
        (!allowed.has(node.type) ||
          (node.type === "GridSection" && node.props && containsUnavailableGridChild(node.props, allowed)));
    });
  });

export function getPuckConfigForPage(page: PuckEditorPage): Config<SitePageConfigProps, SitePageRootProps> {
  const allowed = new Set(getPuckBlockTypesForPage(page));
  const unavailable = Object.keys(puckConfig.components).filter(
    (type) => !allowed.has(type as keyof SitePageConfigProps),
  );
  const scopedComponents = Object.fromEntries(
    Object.entries(puckConfig.components).map(([type, definition]) => [
      type,
      unavailable.includes(type)
        ? { ...definition, permissions: { ...definition.permissions, insert: false, duplicate: false } }
        : definition,
    ]),
  ) as typeof puckConfig.components;
  const grid = scopedComponents.GridSection;
  const fields = grid.fields ?? {};
  const pageCategory = page === "product" || page === "collection" ? page : null;
  const rankedCategories = Object.entries(puckConfig.categories ?? {});
  if (pageCategory !== null) {
    const index = rankedCategories.findIndex(([key]) => key === pageCategory);
    if (index > 1) rankedCategories.splice(1, 0, rankedCategories.splice(index, 1)[0]);
  }
  const categories = Object.fromEntries(
    rankedCategories.map(([key, category]) => [
      key,
      {
        ...category,
        // Puck marks hidden-category components matched, so they do not reappear in Other.
        visible: key === "product" ? page === "product" : key === "collection" ? page === "collection" : category.visible,
      },
    ]),
  );
  return {
    ...puckConfig,
    // No uncategorized fallback: new blocks must explicitly join an allowed group.
    categories: { ...categories, other: { visible: false } },
    components: {
      ...scopedComponents,
      GridSection: {
        ...grid,
        resolvePermissions: (data, { permissions }) => ({
          ...permissions,
          duplicate: permissions.duplicate !== false &&
            !containsUnavailableGridChild(data.props as Record<string, unknown>, allowed),
        }),
        fields: {
          ...fields,
          ...Object.fromEntries(gridSlotKeys.map((key, index) => [
            key,
            { ...gridSlotField(`Cột ${index + 1}`), disallow: ["GridSection", ...unavailable] },
          ])),
        },
      },
    },
  };
}
