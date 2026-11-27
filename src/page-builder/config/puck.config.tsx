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
import IconCard from "@/page-builder/components/IconCard";
import GridSection, { type GridSectionRenderProps } from "@/page-builder/components/GridSection";
import { iconPresetOptions } from "@/page-builder/components/IconGlyph";
import { activeColumnCount, gridPresetOptions } from "@/page-builder/components/grid-layout";
import IconImageField from "@/page-builder/fields/iconImageField";
import ThemeField from "@/page-builder/fields/themeField";
import GridSpansField from "@/page-builder/fields/gridSpansField";
import ImageListField from "@/page-builder/fields/imageListField";
import type { StorefrontTheme } from "@/page-builder/theme";
import type {
  BenefitsProps,
  CategoryGridProps,
  FaqSectionProps,
  GridSectionProps,
  HeroProps,
  IconCardProps,
  ImageGalleryProps,
  ImageSectionProps,
  MediaValue,
  ProductGridProps,
  ProductSearchProps,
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
    // shortcut: one page up to 100 items; add pagination if the library grows.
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

const gridSpansField: Field<GridSectionProps["spans"]> = {
  type: "custom",
  label: "Độ rộng cột",
  render: (props) => (
    <GridSpansField
      value={props.value}
      onChange={(value) => props.onChange(value)}
      readOnly={props.readOnly}
    />
  ),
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
export const puckConfig: Config<SitePageProps, SitePageRootProps> = {
  categories: {
    content: {
      title: "Nội dung",
      components: ["HeroSection", "RichTextSection", "ImageSection", "PromoBanner", "ImageGallery"],
    },
    catalog: {
      title: "Sản phẩm & danh mục",
      components: ["ProductGrid", "CategoryGrid", "ProductSearch"],
    },
    blocks: {
      title: "Khối bổ trợ",
      components: ["BenefitsSection", "IconCard", "FaqSection", "GridSection"],
    },
  },
  components: {
    HeroSection: {
      label: "Hero",
      fields: {
        eyebrow: { type: "text", label: "Nhãn nhỏ" },
        title: { type: "text", label: "Tiêu đề" },
        description: { type: "textarea", label: "Mô tả" },
        buttonLabel: { type: "text", label: "Nhãn nút" },
        buttonHref: { type: "text", label: "Liên kết nút" },
        image: mediaField,
      },
      defaultProps: {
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
      },
      defaultProps: {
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
      },
      defaultProps: {
        title: "Ưu đãi đặc biệt",
        description: "Khám phá bộ sưu tập mới của chúng tôi.",
        buttonLabel: "Xem ngay",
        buttonHref: "/collections/all",
        image: null,
        align: "left",
      },
      render: (props: PromoBannerProps) => <PromoBanner {...props} />,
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
    GridSection: {
      label: "Lưới bố cục",
      fields: {
        preset: { type: "select", label: "Bố cục", options: gridPresetOptions },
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
          label: "Padding",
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
        column1: gridSlotField("Cột 1"),
        column2: gridSlotField("Cột 2"),
        column3: gridSlotField("Cột 3"),
        column4: gridSlotField("Cột 4"),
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
        return { title: { type: "text", label: "Tiêu đề trang" }, theme: undefined };
      }

      return {
        title: { type: "text", label: "Tiêu đề trang" },
        theme: themeField,
      };
    },
  },
};