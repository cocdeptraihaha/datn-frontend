import type { Config } from "@puckeditor/core";
import api from "@/lib/api";
import HeroSection from "@/page-builder/components/HeroSection";
import RichTextSection from "@/page-builder/components/RichTextSection";
import ImageSection from "@/page-builder/components/ImageSection";
import ProductGrid from "@/page-builder/components/ProductGrid";
import CategoryGrid from "@/page-builder/components/CategoryGrid";
import BenefitsSection from "@/page-builder/components/BenefitsSection";
import type {
  BenefitsProps,
  CategoryGridProps,
  HeroProps,
  ImageSectionProps,
  ProductGridProps,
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
    // shortcut: the media endpoint returns one page (20 items); add pagination
    // if the library grows beyond that.
    const res = await api.get("/admin/media");
    const rows: MediaRow[] = res.data?.data ?? res.data ?? [];

    return rows
      .filter((row) => IMAGE_MIME_TYPES.has(row.mime_type ?? ""))
      .filter((row) => {
        if (!query) return true;
        const label = `${row.alt_text ?? ""} ${row.path ?? ""}`.toLowerCase();

        return label.includes(query.toLowerCase());
      })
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

export const puckConfig: Config<SitePageProps, SitePageRootProps> = {
  categories: {
    content: {
      title: "Nội dung",
      components: ["HeroSection", "RichTextSection", "ImageSection"],
    },
    catalog: {
      title: "Sản phẩm & danh mục",
      components: ["ProductGrid", "CategoryGrid"],
    },
    trust: {
      title: "Niềm tin",
      components: ["BenefitsSection"],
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
            icon: {
              type: "select",
              label: "Biểu tượng",
              options: [
                { label: "Giao hàng", value: "truck" },
                { label: "Bảo hành", value: "shield" },
                { label: "Đổi trả", value: "refresh" },
                { label: "Hỗ trợ", value: "headphones" },
                { label: "Khác", value: "sparkles" },
              ],
            },
            title: { type: "text", label: "Tiêu đề mục" },
            description: { type: "text", label: "Mô tả mục" },
          },
          defaultItemProps: {
            icon: "sparkles",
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
  },
  root: {
    fields: {
      title: { type: "text", label: "Tiêu đề trang" },
    },
    defaultProps: {
      title: "Trang",
    },
  },
};
