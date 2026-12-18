import type { SitePageData } from "@/page-builder/types";

type LayoutBlock = {
  type: string;
  props: Record<string, unknown>;
};

type GridSlotKey = "column1" | "column2" | "column3" | "column4";

type GridPreset =
  | "one"
  | "halves"
  | "third-left"
  | "third-right"
  | "thirds"
  | "quarters";

export type ProductLayoutPreset = {
  id: string;
  name: string;
  description: string;
  industry: string;
  product: SitePageData;
};

const block = (
  id: string,
  type: string,
  props: Record<string, unknown> = {},
): LayoutBlock => ({
  type,
  props: { id, ...props },
});

const grid = (
  id: string,
  preset: GridPreset,
  columns: Partial<Record<GridSlotKey, LayoutBlock[]>>,
  extra: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "GridSection", {
    preset,
    gap: "md",
    padding: "none",
    align: "stretch",
    maxWidth: "full",
    ...extra,
    ...columns,
  });

const page = (title: string, content: LayoutBlock[]): SitePageData =>
  ({
    content,
    root: { props: { title } },
  }) as unknown as SitePageData;

const gallery = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "ProductGallery", {
    title: "",
    layout: "carousel",
    aspectRatio: "square",
    showThumbnails: true,
    showZoom: false,
    ...props,
  });

const heading = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "ProductHeading", {
    eyebrow: "",
    alignment: "left",
    headingLevel: "h1",
    showBrand: true,
    showRating: true,
    showSku: false,
    ...props,
  });

const price = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "ProductPrice", {
    alignment: "left",
    showCompareAt: true,
    showDiscountBadge: true,
    showTaxNote: false,
    ...props,
  });

const variants = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "ProductVariants", {
    title: "Phân loại",
    selectorStyle: "buttons",
    showStock: true,
    showLabels: true,
    ...props,
  });

const purchase = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "ProductPurchase", {
    ctaLabel: "Thêm vào giỏ",
    buyNowLabel: "Mua ngay",
    note: "",
    showQuantity: true,
    showAddToCart: true,
    showBuyNow: true,
    stickyMobile: false,
    ...props,
  });

const description = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "ProductDescription", {
    title: "Mô tả sản phẩm",
    maxLines: 6,
    collapsible: false,
    defaultExpanded: true,
    emptyText: "Chưa có mô tả cho sản phẩm này.",
    ...props,
  });

const specs = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "ProductSpecs", {
    title: "Thông số kỹ thuật",
    mode: "grouped",
    emptyText: "Chưa có thông số kỹ thuật cho sản phẩm này.",
    rows: [],
    ...props,
  });

const reviews = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "ProductReviews", {
    title: "Đánh giá sản phẩm",
    limit: 10,
    showSummary: true,
    showForm: true,
    ...props,
  });

const related = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "ProductRelated", {
    title: "Sản phẩm liên quan",
    source: "same_category",
    limit: 8,
    columns: 4,
    showPrice: true,
    ...props,
  });

const story = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "StorySection", {
    eyebrow: "Câu chuyện",
    title: "Câu chuyện thương hiệu",
    description:
      "Kể câu chuyện về sản phẩm, chất liệu và giá trị cửa hàng mang đến cho khách hàng.",
    quote: "Chất lượng nằm ở sự chân thành trong từng lựa chọn.",
    signature: "Đội ngũ cửa hàng",
    image: null,
    imagePosition: "left",
    buttonLabel: "Tìm hiểu thêm",
    buttonHref: "/about",
    headingStyle: "sans",
    ...props,
  });

const benefits = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "BenefitsSection", {
    title: "Vì sao chọn sản phẩm này",
    items: [
      {
        icon: "truck",
        iconImage: null,
        title: "Giao hàng toàn quốc",
        description: "Theo chính sách vận chuyển của cửa hàng",
      },
      {
        icon: "shield",
        iconImage: null,
        title: "Bảo hành theo chính sách",
        description: "Hỗ trợ rõ ràng trước và sau khi mua",
      },
      {
        icon: "refresh",
        iconImage: null,
        title: "Đổi trả thuận tiện",
        description: "Theo điều kiện đổi trả của cửa hàng",
      },
      {
        icon: "headphones",
        iconImage: null,
        title: "Tư vấn tận tâm",
        description: "Sẵn sàng giải đáp khi bạn cần",
      },
    ],
    ...props,
  });

const faq = (
  id: string,
  props: Record<string, unknown> = {},
): LayoutBlock =>
  block(id, "FaqSection", {
    title: "Câu hỏi thường gặp",
    openFirst: true,
    items: [
      {
        question: "Thời gian giao hàng như thế nào?",
        answer:
          "Thời gian giao hàng phụ thuộc khu vực; vui lòng xem chính sách vận chuyển của cửa hàng.",
      },
      {
        question: "Điều kiện đổi trả ra sao?",
        answer:
          "Đổi trả áp dụng theo điều kiện được nêu trong chính sách đổi trả của cửa hàng.",
      },
    ],
    ...props,
  });

const basicProductLayout = (): SitePageData =>
  page("Trang chi tiết sản phẩm", [
    grid(
      "pl-basic-main",
      "halves",
      {
        column1: [
          gallery("pl-basic-gallery", {
            layout: "carousel",
            aspectRatio: "square",
            showThumbnails: true,
          }),
        ],
        column2: [
          heading("pl-basic-heading"),
          price("pl-basic-price"),
          variants("pl-basic-variants"),
          purchase("pl-basic-purchase"),
        ],
      },
      {
        gap: "lg",
        align: "start",
        maxWidth: "wide",
        spans: {
          column1: { mobile: 12, tablet: 6, desktop: 6 },
          column2: { mobile: 12, tablet: 6, desktop: 6 },
        },
      },
    ),
    description("pl-basic-description"),
    specs("pl-basic-specs"),
    reviews("pl-basic-reviews"),
    related("pl-basic-related"),
  ]);

export const createDefaultProductLayout = (): SitePageData =>
  basicProductLayout();

export const productLayouts: ProductLayoutPreset[] = [
  {
    id: "product-layout-basic",
    name: "Cơ bản 6/6",
    description:
      "Hai cột 6/6 cân đối với ảnh sản phẩm bên trái và thông tin mua hàng bên phải, xếp chồng trên điện thoại.",
    industry: "Tổng quát",
    product: basicProductLayout(),
  },
  {
    id: "product-layout-fashion",
    name: "Thời trang",
    description:
      "Thư viện ảnh lớn 8/12 với cột mua hàng ghim 4/12, giữ nút mua luôn trong tầm mắt khi khách cuộn xem ảnh.",
    industry: "Thời trang",
    product: page("Mẫu bố cục sản phẩm thời trang", [
      grid(
        "pl-fashion-main",
        "halves",
        {
          column1: [
            gallery("pl-fashion-gallery", {
              layout: "stacked",
              aspectRatio: "portrait",
              showThumbnails: true,
              showZoom: true,
            }),
          ],
          column2: [
            heading("pl-fashion-heading", {
              eyebrow: "Bộ sưu tập mới",
              showSku: true,
            }),
            price("pl-fashion-price", { showTaxNote: true }),
            variants("pl-fashion-variants", {
              selectorStyle: "buttons",
            }),
            purchase("pl-fashion-purchase", {
              ctaLabel: "Thêm vào túi",
              note: "Miễn phí đổi trả trong 7 ngày theo chính sách cửa hàng.",
            }),
          ],
        },
        {
          gap: "lg",
          align: "start",
          maxWidth: "wide",
          stickyColumn: "column2",
          spans: {
            column1: { mobile: 12, tablet: 8, desktop: 8 },
            column2: { mobile: 12, tablet: 4, desktop: 4 },
          },
        },
      ),
      story("pl-fashion-story", {
        eyebrow: "Câu chuyện chất liệu",
        title: "Được may đo cho nhịp sống mỗi ngày",
        description:
          "Bổ sung thông tin về chất liệu, cách bảo quản và cảm hứng thiết kế của sản phẩm.",
        quote: "Mặc đẹp là khi bạn cảm thấy thoải mái và là chính mình.",
        signature: "Nhà sáng tạo",
        imagePosition: "right",
        buttonLabel: "Xem câu chuyện thương hiệu",
        buttonHref: "/about",
        headingStyle: "serif",
      }),
      description("pl-fashion-description", {
        title: "Chi tiết sản phẩm",
        maxLines: 8,
        collapsible: true,
      }),
      specs("pl-fashion-specs", { mode: "accordion" }),
      reviews("pl-fashion-reviews"),
      related("pl-fashion-related", {
        title: "Gợi ý phối cùng sản phẩm",
        source: "same_category",
        columns: 4,
      }),
    ]),
  },
  {
    id: "product-layout-electronics",
    name: "Điện tử & công nghệ",
    description:
      "Ba cột 4/4/4 tách riêng ảnh, cụm mua hàng và thẻ thông số nổi bật để khách so sánh thiết bị nhanh.",
    industry: "Điện tử",
    product: page("Mẫu bố cục sản phẩm điện tử", [
      grid(
        "pl-electronics-main",
        "thirds",
        {
          column1: [
            gallery("pl-electronics-gallery", {
              layout: "grid",
              aspectRatio: "square",
              showThumbnails: true,
              showZoom: true,
            }),
          ],
          column2: [
            heading("pl-electronics-heading", {
              eyebrow: "Thiết bị chính hãng",
              showSku: true,
            }),
            price("pl-electronics-price", { showTaxNote: true }),
            variants("pl-electronics-variants", {
              title: "Cấu hình",
              selectorStyle: "dropdown",
            }),
            purchase("pl-electronics-purchase", {
              note: "Bảo hành theo chính sách cửa hàng.",
            }),
          ],
          column3: [
            specs("pl-electronics-specs", {
              title: "Thông số nổi bật",
              mode: "highlights",
            }),
          ],
        },
        {
          gap: "md",
          align: "start",
          maxWidth: "wide",
          spans: {
            column1: { mobile: 12, tablet: 4, desktop: 4 },
            column2: { mobile: 12, tablet: 4, desktop: 4 },
            column3: { mobile: 12, tablet: 4, desktop: 4 },
          },
        },
      ),
      description("pl-electronics-description", {
        title: "Mô tả thiết bị",
        maxLines: 8,
      }),
      faq("pl-electronics-faq", {
        title: "Thông số & bảo hành",
        items: [
          {
            question: "Sản phẩm có bảo hành không?",
            answer:
              "Điều kiện bảo hành theo chính sách của cửa hàng và được tư vấn khi mua.",
          },
          {
            question: "Làm sao để kiểm tra tương thích?",
            answer:
              "Xem mục thông số và liên hệ tư vấn để kiểm tra nhu cầu sử dụng cụ thể.",
          },
        ],
      }),
      reviews("pl-electronics-reviews"),
      related("pl-electronics-related", {
        title: "Thiết bị cùng danh mục",
        source: "same_category",
        columns: 4,
      }),
    ]),
  },
  {
    id: "product-layout-beauty",
    name: "Mỹ phẩm",
    description:
      "Ảnh xếp dọc so le trong cột 7/12 cùng câu chuyện thương hiệu mềm mại và chi tiết sản phẩm chia 6/6.",
    industry: "Mỹ phẩm",
    product: page("Mẫu bố cục sản phẩm mỹ phẩm", [
      grid(
        "pl-beauty-main",
        "halves",
        {
          column1: [
            gallery("pl-beauty-gallery", {
              layout: "stacked",
              aspectRatio: "portrait",
              showThumbnails: true,
              showZoom: true,
            }),
          ],
          column2: [
            heading("pl-beauty-heading", {
              eyebrow: "Chăm sóc mỗi ngày",
            }),
            price("pl-beauty-price"),
            variants("pl-beauty-variants", {
              title: "Lựa chọn sản phẩm",
              selectorStyle: "buttons",
            }),
            purchase("pl-beauty-purchase", {
              note: "Tư vấn cách dùng khi cần hỗ trợ.",
            }),
          ],
        },
        {
          gap: "lg",
          padding: "sm",
          align: "start",
          maxWidth: "wide",
          spans: {
            column1: { mobile: 12, tablet: 7, desktop: 7 },
            column2: { mobile: 12, tablet: 5, desktop: 5 },
          },
        },
      ),
      story("pl-beauty-story", {
        eyebrow: "Câu chuyện làm đẹp",
        title: "Chăm sóc bắt đầu từ sự thấu hiểu",
        description:
          "Chia sẻ cảm hứng làm nên sản phẩm và thói quen chăm sóc nhẹ nhàng mỗi ngày.",
        quote: "Hãy lắng nghe làn da và cơ thể của mình mỗi ngày.",
        signature: "Đội ngũ cửa hàng",
        imagePosition: "left",
        buttonLabel: "Tìm hiểu thêm",
        buttonHref: "/about",
        headingStyle: "serif",
      }),
      grid(
        "pl-beauty-detail",
        "halves",
        {
          column1: [
            description("pl-beauty-description", {
              title: "Cảm hứng & hướng dẫn",
              maxLines: 8,
              collapsible: true,
            }),
          ],
          column2: [
            specs("pl-beauty-specs", {
              title: "Thành phần & thông số",
              mode: "grouped",
            }),
          ],
        },
        {
          gap: "md",
          align: "start",
          maxWidth: "wide",
          spans: {
            column1: { mobile: 12, tablet: 6, desktop: 6 },
            column2: { mobile: 12, tablet: 6, desktop: 6 },
          },
        },
      ),
      reviews("pl-beauty-reviews"),
      related("pl-beauty-related", {
        title: "Sản phẩm chăm sóc liên quan",
        source: "same_category",
        columns: 4,
      }),
    ]),
  },
  {
    id: "product-layout-luxury",
    name: "Cao cấp",
    description:
      "Thư viện ảnh toàn chiều rộng, tiêu đề lớn căn giữa và bố cục rộng 6/6 cho trải nghiệm chỉn chu, sang trọng.",
    industry: "Cao cấp",
    product: page("Mẫu bố cục sản phẩm cao cấp", [
      grid(
        "pl-luxury-gallery-row",
        "one",
        {
          column1: [
            gallery("pl-luxury-gallery", {
              layout: "carousel",
              aspectRatio: "landscape",
              showThumbnails: false,
              showZoom: true,
            }),
          ],
        },
        {
          gap: "none",
          padding: "none",
          align: "stretch",
          maxWidth: "full",
          spans: {
            column1: { mobile: 12, tablet: 12, desktop: 12 },
          },
        },
      ),
      grid(
        "pl-luxury-main",
        "halves",
        {
          column1: [
            heading("pl-luxury-heading", {
              eyebrow: "Bộ sưu tập cao cấp",
              alignment: "center",
              showSku: true,
            }),
            price("pl-luxury-price", {
              alignment: "center",
              showTaxNote: true,
            }),
            variants("pl-luxury-variants", {
              title: "Phiên bản",
              selectorStyle: "buttons",
            }),
            purchase("pl-luxury-purchase", {
              ctaLabel: "Thêm vào giỏ hàng",
              note: "Đóng gói cao cấp và hỗ trợ giao hàng theo chính sách cửa hàng.",
            }),
          ],
          column2: [
            description("pl-luxury-description", {
              title: "Giới thiệu sản phẩm",
              maxLines: 10,
            }),
            specs("pl-luxury-specs", {
              title: "Thông số chi tiết",
              mode: "grouped",
            }),
          ],
        },
        {
          gap: "lg",
          padding: "md",
          align: "start",
          maxWidth: "wide",
          spans: {
            column1: { mobile: 12, tablet: 6, desktop: 6 },
            column2: { mobile: 12, tablet: 6, desktop: 6 },
          },
        },
      ),
      story("pl-luxury-story", {
        eyebrow: "Thương hiệu",
        title: "Tinh tế trong từng chi tiết",
        description:
          "Kể câu chuyện về chất liệu, quy trình hoàn thiện và cam kết của cửa hàng.",
        quote: "Giá trị cao cấp nằm ở sự chỉn chu trong cả những điều nhỏ nhất.",
        signature: "Đội ngũ cửa hàng",
        imagePosition: "right",
        buttonLabel: "Khám phá thương hiệu",
        buttonHref: "/about",
        headingStyle: "serif",
      }),
      reviews("pl-luxury-reviews"),
      related("pl-luxury-related", {
        title: "Khám phá thêm",
        source: "related",
        columns: 4,
      }),
    ]),
  },
  {
    id: "product-layout-landing",
    name: "Landing page",
    description:
      "Trang sản phẩm dài nhiều nhịp với lợi ích, câu chuyện, FAQ và cụm mua hàng lặp lại gần cuối trang.",
    industry: "Landing page",
    product: page("Mẫu bố cục sản phẩm dạng landing page", [
      grid(
        "pl-landing-main",
        "halves",
        {
          column1: [
            gallery("pl-landing-gallery", {
              layout: "carousel",
              aspectRatio: "square",
              showThumbnails: true,
            }),
          ],
          column2: [
            heading("pl-landing-heading", {
              eyebrow: "Sản phẩm nổi bật",
            }),
            price("pl-landing-price"),
            variants("pl-landing-variants", {
              selectorStyle: "buttons",
            }),
            purchase("pl-landing-purchase-top", {
              ctaLabel: "Thêm vào giỏ",
              buyNowLabel: "Mua ngay",
              note: "Đặt hàng ngay hôm nay theo chính sách cửa hàng.",
            }),
          ],
        },
        {
          gap: "lg",
          align: "start",
          maxWidth: "wide",
          spans: {
            column1: { mobile: 12, tablet: 6, desktop: 6 },
            column2: { mobile: 12, tablet: 6, desktop: 6 },
          },
        },
      ),
      benefits("pl-landing-benefits"),
      grid(
        "pl-landing-detail",
        "halves",
        {
          column1: [
            description("pl-landing-description", {
              title: "Vì sao nên chọn sản phẩm",
              maxLines: 10,
            }),
          ],
          column2: [
            specs("pl-landing-specs", {
              title: "Thông số cần biết",
              mode: "tabs",
            }),
          ],
        },
        {
          gap: "md",
          align: "start",
          maxWidth: "wide",
          spans: {
            column1: { mobile: 12, tablet: 6, desktop: 6 },
            column2: { mobile: 12, tablet: 6, desktop: 6 },
          },
        },
      ),
      story("pl-landing-story", {
        eyebrow: "Câu chuyện sản phẩm",
        title: "Được tạo ra để đồng hành lâu dài",
        description:
          "Bổ sung thông tin về quy trình, nguyên liệu và cam kết chất lượng.",
        quote: "Một sản phẩm tốt luôn bắt đầu từ sự tử tế với người dùng.",
        signature: "Đội ngũ cửa hàng",
        imagePosition: "left",
        buttonLabel: "Tìm hiểu thêm",
        buttonHref: "/about",
        headingStyle: "sans",
      }),
      grid(
        "pl-landing-cta",
        "halves",
        {
          column1: [
            block("pl-landing-cta-text", "RichTextSection", {
              title: "Sẵn sàng đặt hàng?",
              content:
                "Chọn biến thể phù hợp và hoàn tất đặt hàng ngay mà không cần cuộn lại đầu trang.",
            }),
          ],
          column2: [
            purchase("pl-landing-purchase-bottom", {
              ctaLabel: "Đặt hàng ngay",
              buyNowLabel: "Mua ngay",
              note: "Hỗ trợ đổi trả theo chính sách cửa hàng.",
            }),
          ],
        },
        {
          gap: "md",
          padding: "md",
          align: "center",
          maxWidth: "wide",
          spans: {
            column1: { mobile: 12, tablet: 6, desktop: 6 },
            column2: { mobile: 12, tablet: 6, desktop: 6 },
          },
        },
      ),
      faq("pl-landing-faq"),
      reviews("pl-landing-reviews"),
      related("pl-landing-related", {
        title: "Sản phẩm liên quan",
        source: "same_category",
        columns: 4,
      }),
    ]),
  },
  {
    id: "product-layout-minimal",
    name: "Tối giản",
    description:
      "Một cột gọn gàng, nhịp đọc tuần tự từ ảnh, thông tin mua hàng đến thông số, đánh giá và sản phẩm liên quan.",
    industry: "Tối giản",
    product: page("Mẫu bố cục sản phẩm tối giản", [
      grid(
        "pl-minimal-stack",
        "one",
        {
          column1: [
            gallery("pl-minimal-gallery", {
              layout: "stacked",
              aspectRatio: "auto",
              showThumbnails: true,
            }),
            heading("pl-minimal-heading"),
            price("pl-minimal-price"),
            variants("pl-minimal-variants", {
              title: "Lựa chọn",
              selectorStyle: "dropdown",
            }),
            purchase("pl-minimal-purchase"),
            description("pl-minimal-description", {
              title: "Mô tả sản phẩm",
              maxLines: 12,
            }),
            specs("pl-minimal-specs", {
              title: "Thông số",
              mode: "accordion",
            }),
            reviews("pl-minimal-reviews"),
            related("pl-minimal-related", {
              title: "Có thể bạn cũng thích",
              source: "same_category",
              columns: 2,
            }),
          ],
        },
        {
          gap: "lg",
          padding: "md",
          align: "stretch",
          maxWidth: "normal",
          spans: {
            column1: { mobile: 12, tablet: 12, desktop: 12 },
          },
        },
      ),
    ]),
  },
];
