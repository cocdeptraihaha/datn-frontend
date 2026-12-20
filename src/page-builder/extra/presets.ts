import type { SitePageData } from "@/page-builder/types";

type PresetBlock = {
  type: string;
  props: Record<string, unknown>;
};

type PresetTheme = {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  foreground: string;
};

export type ExtraPreset = {
  id: string;
  name: string;
  description: string;
  industry: string;
  home: SitePageData;
  product: SitePageData;
  collection: SitePageData;
};

const block = (
  id: string,
  type: string,
  props: Record<string, unknown> = {},
): PresetBlock => ({
  type,
  props: { id, ...props },
});

type GridSlotKey = "column1" | "column2" | "column3" | "column4";

const grid = (
  id: string,
  preset: "one" | "halves" | "third-left" | "third-right" | "thirds" | "quarters",
  columns: Partial<Record<GridSlotKey, PresetBlock[]>>,
  extra: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "GridSection", {
    preset,
    gap: "md",
    padding: "none",
    align: "stretch",
    maxWidth: "full",
    ...extra,
    ...columns,
  });

const page = (
  title: string,
  content: PresetBlock[],
  theme?: PresetTheme,
): SitePageData =>
  ({
    content,
    root: { props: theme ? { title, theme } : { title } },
  }) as unknown as SitePageData;

const hero = (id: string, props: Record<string, unknown>): PresetBlock =>
  block(id, "HeroSection", {
    eyebrow: "",
    title: "",
    description: "",
    buttonLabel: "Xem sản phẩm",
    buttonHref: "/collections/all",
    image: null,
    ...props,
  });

const benefits = (
  id: string,
  items: { icon: string; title: string; description: string }[],
  props: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "BenefitsSection", {
    title: "Vì sao chọn chúng tôi",
    items: items.map((item) => ({ ...item, iconImage: null })),
    ...props,
  });

const categoryGrid = (
  id: string,
  title: string,
  limit = 6,
): PresetBlock => block(id, "CategoryGrid", { title, limit });

const productGrid = (
  id: string,
  title: string,
  limit = 6,
  extra: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "ProductGrid", {
    title,
    source: "latest",
    categorySlug: "",
    limit,
    ...extra,
  });

const richText = (id: string, title: string, content: string): PresetBlock =>
  block(id, "RichTextSection", { title, content });

const promo = (id: string, props: Record<string, unknown>): PresetBlock =>
  block(id, "PromoBanner", {
    title: "",
    description: "",
    buttonLabel: "Khám phá",
    buttonHref: "/collections/all",
    image: null,
    align: "left",
    ...props,
  });

const story = (
  id: string,
  props: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "StorySection", {
    eyebrow: "Câu chuyện",
    title: "Chúng tôi tin vào những trải nghiệm trọn vẹn",
    description:
      "Từ khâu chọn sản phẩm đến khi trao tận tay khách hàng, mỗi chi tiết đều được chuẩn bị cẩn thận.",
    quote: "Chất lượng nằm ở sự chân thành trong từng lựa chọn.",
    signature: "Đội ngũ cửa hàng",
    image: null,
    imagePosition: "left",
    buttonLabel: "Tìm hiểu thêm",
    buttonHref: "/about",
    headingStyle: "sans",
    ...props,
  });

const team = (
  id: string,
  props: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "TeamSection", {
    eyebrow: "Đội ngũ",
    title: "Những người đằng sau cửa hàng",
    description:
      "Giới thiệu những người trực tiếp chọn lọc sản phẩm và chăm sóc khách hàng.",
    columns: "3",
    headingStyle: "sans",
    members: [
      {
        name: "Nguyễn Minh Anh",
        role: "Nhà sáng lập",
        bio: "Phụ trách tuyển chọn sản phẩm và định hướng trải nghiệm khách hàng.",
        photo: null,
        href: "",
      },
      {
        name: "Trần Thu Hà",
        role: "Thiết kế & nội dung",
        bio: "Kể câu chuyện thương hiệu qua hình ảnh, bố cục và nội dung cửa hàng.",
        photo: null,
        href: "",
      },
      {
        name: "Lê Quốc Bảo",
        role: "Tư vấn khách hàng",
        bio: "Đồng hành cùng khách hàng trong quá trình chọn sản phẩm và sau mua.",
        photo: null,
        href: "",
      },
    ],
    ...props,
  });

const contact = (
  id: string,
  props: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "ContactSection", {
    eyebrow: "Liên hệ",
    title: "Chúng tôi luôn sẵn sàng lắng nghe",
    description:
      "Để lại thông tin phù hợp hoặc ghé cửa hàng để được tư vấn trực tiếp.",
    hours: "Thứ 2 - Chủ nhật",
    note: "Thay địa chỉ, số điện thoại và email thật của cửa hàng trước khi xuất bản.",
    buttonLabel: "Xem trang liên hệ",
    buttonHref: "/contact",
    headingStyle: "sans",
    channels: [
      {
        icon: "store",
        label: "Cửa hàng",
        value: "Địa chỉ cửa hàng của bạn",
        href: "",
        note: "Ghé thăm và trải nghiệm trực tiếp",
      },
      {
        icon: "phone",
        label: "Điện thoại",
        value: "Số điện thoại liên hệ",
        href: "",
        note: "Trong giờ làm việc",
      },
      {
        icon: "mail",
        label: "Email",
        value: "email@cuahang.vn",
        href: "",
        note: "Phản hồi trong ngày làm việc",
      },
      {
        icon: "clock",
        label: "Giờ mở cửa",
        value: "Thứ 2 - Chủ nhật",
        href: "",
        note: "Theo lịch hoạt động của cửa hàng",
      },
    ],
    ...props,
  });

const policy = (
  id: string,
  props: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "PolicySection", {
    eyebrow: "Chính sách",
    title: "Chính sách mua sắm",
    intro:
      "Các điều khoản cơ bản giúp khách hàng yên tâm khi mua sắm tại cửa hàng.",
    updatedLabel: "Cập nhật theo chính sách hiện hành",
    showToc: true,
    contactNote:
      "Nếu còn câu hỏi về chính sách, hãy liên hệ để được hướng dẫn chi tiết.",
    contactLabel: "Liên hệ",
    contactHref: "/contact",
    headingStyle: "sans",
    sections: [
      {
        heading: "Giao hàng",
        body: "Thời gian và phạm vi giao hàng được thông báo khi xác nhận đơn.",
      },
      {
        heading: "Đổi trả",
        body: "Đổi trả áp dụng theo điều kiện được nêu trong chính sách cửa hàng.",
      },
      {
        heading: "Bảo mật thông tin",
        body: "Thông tin khách hàng được bảo mật và chỉ dùng để xử lý đơn hàng.",
      },
    ],
    ...props,
  });

const timeline = (
  id: string,
  props: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "TimelineSection", {
    eyebrow: "Hành trình",
    title: "Những dấu mốc đáng nhớ",
    description:
      "Ghi lại quá trình xây dựng cửa hàng, sản phẩm và cộng đồng khách hàng.",
    layout: "vertical",
    headingStyle: "sans",
    items: [
      {
        period: "Khởi đầu",
        title: "Bắt đầu từ một ý tưởng",
        description:
          "Cửa hàng ra đời từ mong muốn mang đến lựa chọn phù hợp và đáng tin cậy.",
        image: null,
      },
      {
        period: "Hiện tại",
        title: "Không ngừng hoàn thiện",
        description:
          "Lắng nghe phản hồi và cải thiện sản phẩm, dịch vụ mỗi ngày.",
        image: null,
      },
    ],
    ...props,
  });

const stats = (
  id: string,
  props: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "StatsSection", {
    eyebrow: "Giá trị",
    title: "Điều chúng tôi cam kết",
    description:
      "Thêm số liệu hoặc giá trị thực tế của cửa hàng bạn vào các thẻ bên dưới.",
    variant: "cards",
    columns: "3",
    headingStyle: "sans",
    items: [
      {
        icon: "truck",
        value: "Toàn quốc",
        label: "Giao hàng",
        note: "Theo chính sách vận chuyển",
      },
      {
        icon: "shield",
        value: "Tận tâm",
        label: "Hỗ trợ",
        note: "Đồng hành cùng khách hàng",
      },
      {
        icon: "heart",
        value: "Linh hoạt",
        label: "Đổi trả",
        note: "Theo điều kiện cụ thể",
      },
    ],
    ...props,
  });

const testimonials = (
  id: string,
  props: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "TestimonialsSection", {
    eyebrow: "Khách hàng nói gì",
    title: "Chia sẻ từ khách hàng",
    description:
      "Thay bằng đánh giá thật từ khách hàng của bạn; không nên bịa đặt nội dung.",
    layout: "grid",
    columns: "3",
    headingStyle: "sans",
    items: [
      {
        quote:
          "Sản phẩm được đóng gói cẩn thận, đội ngũ tư vấn phản hồi rõ ràng.",
        author: "Tên khách hàng",
        role: "Khách hàng",
        avatar: null,
      },
      {
        quote: "Trải nghiệm mua sắm thuận tiện và dễ theo dõi đơn hàng.",
        author: "Tên khách hàng",
        role: "Khách hàng",
        avatar: null,
      },
      {
        quote:
          "Nhân viên lắng nghe nhu cầu và tư vấn đúng sản phẩm phù hợp.",
        author: "Tên khách hàng",
        role: "Khách hàng",
        avatar: null,
      },
    ],
    ...props,
  });

const faq = (
  id: string,
  props: Record<string, unknown> = {},
): PresetBlock =>
  block(id, "FaqCategories", {
    title: "Câu hỏi thường gặp",
    description:
      "Chọn danh mục phù hợp để xem nhanh câu trả lời cho từng chủ đề.",
    openFirst: true,
    headingStyle: "sans",
    categories: [
      {
        name: "Mua hàng",
        items: [
          {
            question: "Làm thế nào để đặt hàng?",
            answer:
              "Chọn sản phẩm, thêm vào giỏ và làm theo hướng dẫn thanh toán tại trang đặt hàng.",
          },
          {
            question: "Tôi có thể thay đổi thông tin đơn hàng không?",
            answer:
              "Vui lòng liên hệ cửa hàng sớm để được kiểm tra và hỗ trợ điều chỉnh.",
          },
        ],
      },
      {
        name: "Vận chuyển & đổi trả",
        items: [
          {
            question: "Thời gian giao hàng như thế nào?",
            answer:
              "Thời gian giao hàng phụ thuộc khu vực; vui lòng xem chính sách vận chuyển của cửa hàng.",
          },
          {
            question: "Khi nào được đổi trả?",
            answer:
              "Đổi trả áp dụng theo điều kiện được nêu trong chính sách đổi trả của cửa hàng.",
          },
        ],
      },
    ],
    ...props,
  });

const productBlock = (
  id: string,
  type: string,
  props: Record<string, unknown> = {},
): PresetBlock => block(id, type, props);

const productMain = (prefix: string, extra: Record<string, unknown> = {}) =>
  grid(
    `${prefix}-product-main`,
    "halves",
    {
      column1: [
        productBlock(`${prefix}-product-gallery`, "ProductGallery"),
      ],
      column2: [
        productBlock(`${prefix}-product-heading`, "ProductHeading"),
        productBlock(`${prefix}-product-price`, "ProductPrice"),
        productBlock(`${prefix}-product-variants`, "ProductVariants"),
        productBlock(`${prefix}-product-purchase`, "ProductPurchase"),
      ],
    },
    { maxWidth: "wide", ...extra },
  );

const productCore = (
  prefix: string,
  specsMode: "grouped" | "tabs" | "accordion" | "highlights",
): PresetBlock[] => [
  productMain(prefix),
  productBlock(
    `${prefix}-product-description`,
    "ProductDescription",
  ),
  productBlock(`${prefix}-product-specs`, "ProductSpecs", {
    mode: specsMode,
  }),
];

const productTail = (prefix: string): PresetBlock[] => [
  productBlock(`${prefix}-product-reviews`, "ProductReviews"),
  productBlock(`${prefix}-product-related`, "ProductRelated", { source: "semantic" }),
];

export const extraPresets: ExtraPreset[] = [
  {
    id: "electronics",
    name: "Điện tử & công nghệ",
    description:
      "Bảng màu xanh công nghệ, nhịp bố cục gọn gàng, tập trung vào thông số, bảo hành và so sánh sản phẩm.",
    industry: "electronics",
    home: page(
      "Trang chủ Điện tử",
      [
        hero("el-home-hero", {
          eyebrow: "Thiết bị chính hãng",
          title: "Công nghệ tốt cho nhịp sống hiện đại",
          description:
            "Lựa chọn thiết bị phù hợp với nhu cầu, kèm thông tin rõ ràng và hỗ trợ tận tâm.",
          buttonLabel: "Khám phá sản phẩm",
          buttonHref: "/collections/all",
        }),
        benefits("el-home-benefits", [
          {
            icon: "truck",
            title: "Giao hàng toàn quốc",
            description: "Theo chính sách vận chuyển của cửa hàng",
          },
          {
            icon: "shield",
            title: "Bảo hành theo chính sách",
            description: "Hướng dẫn rõ ràng khi cần hỗ trợ",
          },
          {
            icon: "headphones",
            title: "Tư vấn kỹ thuật",
            description: "Giải đáp trước và sau khi mua",
          },
          {
            icon: "credit-card",
            title: "Thanh toán linh hoạt",
            description: "Chọn phương thức phù hợp khi đặt hàng",
          },
        ]),
        grid(
          "el-home-catalog",
          "halves",
          {
            column1: [categoryGrid("el-home-categories", "Danh mục công nghệ", 4)],
            column2: [
              productGrid("el-home-products", "Sản phẩm nổi bật", 4),
            ],
          },
        ),
        story("el-home-story", {
          eyebrow: "Thương hiệu",
          title: "Chọn thiết bị theo cách dễ hiểu",
          description:
            "Chúng tôi ưu tiên thông tin rõ ràng để bạn so sánh và chọn đúng nhu cầu.",
          quote: "Đúng nhu cầu quan trọng hơn thật nhiều tính năng.",
          signature: "Đội ngũ tư vấn kỹ thuật",
          imagePosition: "right",
          buttonLabel: "Xem giới thiệu",
        }),
        stats("el-home-stats", {
          variant: "tinted",
          columns: "3",
          title: "Điều chúng tôi cam kết",
          items: [
            {
              icon: "sparkles",
              value: "Rõ ràng",
              label: "Thông tin sản phẩm",
              note: "Dễ so sánh trước khi chọn",
            },
            {
              icon: "headphones",
              value: "Nhanh chóng",
              label: "Hỗ trợ kỹ thuật",
              note: "Giải đáp trong giờ làm việc",
            },
            {
              icon: "shield",
              value: "Tận tâm",
              label: "Chăm sóc sau mua",
              note: "Đồng hành theo chính sách",
            },
          ],
        }),
        timeline("el-home-timeline", {
          layout: "alternating",
          eyebrow: "Hành trình",
          title: "Phát triển cùng công nghệ",
          items: [
            {
              period: "Khởi đầu",
              title: "Hiểu đúng nhu cầu người dùng",
              description:
                "Bắt đầu từ việc lắng nghe và phân loại nhu cầu sử dụng thực tế.",
              image: null,
            },
            {
              period: "Hiện tại",
              title: "Tối ưu trải nghiệm chọn mua",
              description:
                "Sắp xếp thông tin, bộ lọc và tư vấn để việc chọn thiết bị dễ dàng hơn.",
              image: null,
            },
          ],
        }),
        testimonials("el-home-testimonials", {
          title: "Khách hàng chia sẻ",
          description:
            "Thay nội dung bên dưới bằng đánh giá thật từ khách hàng của bạn.",
        }),
        faq("el-home-faq", {
          categories: [
            {
              name: "Mua thiết bị",
              items: [
                {
                  question: "Làm sao để so sánh các sản phẩm?",
                  answer:
                    "Sử dụng trang sản phẩm và bộ lọc danh mục để xem thông số chi tiết.",
                },
                {
                  question: "Cần tư vấn cấu hình phù hợp?",
                  answer:
                    "Liên hệ cửa hàng để được gợi ý theo nhu cầu sử dụng của bạn.",
                },
              ],
            },
            {
              name: "Bảo hành & kỹ thuật",
              items: [
                {
                  question: "Bảo hành được áp dụng thế nào?",
                  answer:
                    "Điều kiện bảo hành được ghi trong chính sách của cửa hàng.",
                },
                {
                  question: "Hỗ trợ cài đặt và sử dụng?",
                  answer:
                    "Đội ngũ kỹ thuật hỗ trợ hướng dẫn cơ bản khi cần.",
                },
              ],
            },
          ],
        }),
        contact("el-home-contact", {
          title: "Cần tư vấn trước khi mua?",
          description:
            "Liên hệ cửa hàng để được hỗ trợ chọn thiết bị phù hợp với nhu cầu.",
        }),
      ],
      {
        primary: "#155e75",
        accent: "#b45309",
        background: "#eef2f6",
        surface: "#ffffff",
        foreground: "#0f172a",
      },
    ),
    product: page("Mẫu trang sản phẩm Điện tử", [
      ...productCore("el", "tabs"),
      faq("el-product-faq", {
        title: "Thông số & bảo hành",
        categories: [
          {
            name: "Bảo hành",
            items: [
              {
                question: "Sản phẩm có bảo hành không?",
                answer:
                  "Điều kiện bảo hành theo chính sách của cửa hàng và được hiển thị khi tư vấn.",
              },
            ],
          },
          {
            name: "Tương thích",
            items: [
              {
                question: "Làm sao biết sản phẩm phù hợp?",
                answer:
                  "Xem mục thông số và liên hệ tư vấn để kiểm tra nhu cầu cụ thể.",
              },
            ],
          },
        ],
      }),
      ...productTail("el"),
    ]),
    collection: page("Mẫu trang bộ sưu tập Điện tử", [
      promo("el-collection-intro", {
        eyebrow: "Bộ sưu tập",
        title: "Danh mục thiết bị nổi bật",
        description:
          "Tổng hợp các sản phẩm đang có tại cửa hàng, cập nhật theo catalog.",
      }),
      productBlock("el-collection-listing", "CollectionListing"),
      stats("el-collection-stats", {
        variant: "inline",
        columns: "3",
        title: "Cam kết khi mua hàng",
      }),
      faq("el-collection-faq", {
        title: "Hỏi đáp nhanh",
      }),
    ]),
  },

  {
    id: "fashion",
    name: "Thời trang",
    description:
      "Tông đỏ rượu vang, chữ có chân và bố cục tạp chí nhấn vào hình ảnh, câu chuyện thương hiệu và bộ sưu tập.",
    industry: "fashion",
    home: page(
      "Trang chủ Thời trang",
      [
        hero("fa-home-hero", {
          eyebrow: "Bộ sưu tập mới",
          title: "Phong cách được kể qua từng đường nét",
          description:
            "Khám phá những thiết kế được chọn lọc cho nhịp sống hiện đại.",
          buttonLabel: "Xem bộ sưu tập",
          buttonHref: "/collections/all",
        }),
        story("fa-home-story", {
          eyebrow: "Câu chuyện thương hiệu",
          title: "Thời trang bền vững với chất liệu chọn lọc",
          description:
            "Chúng tôi tin rằng một món đồ tốt đồng hành cùng bạn qua nhiều năm, không chỉ một mùa.",
          quote: "Mặc đẹp là khi bạn cảm thấy thoải mái và là chính mình.",
          signature: "Nhà sáng lập",
          imagePosition: "left",
          headingStyle: "serif",
        }),
        categoryGrid("fa-home-categories", "Danh mục thời trang", 4),
        productGrid("fa-home-products", "Bộ sưu tập mới", 6, {
          title: "Bộ sưu tập mới",
        }),
        grid(
          "fa-home-people",
          "halves",
          {
            column1: [
              team("fa-home-team", {
                columns: "2",
                headingStyle: "serif",
                title: "Những người sáng tạo",
                members: [
                  {
                    name: "Nguyễn Minh Anh",
                    role: "Giám đốc sáng tạo",
                    bio: "Định hướng phong cách và tuyển chọn chất liệu cho từng bộ sưu tập.",
                    photo: null,
                    href: "",
                  },
                  {
                    name: "Trần Thu Hà",
                    role: "Nhà thiết kế",
                    bio: "Phát triển phom dáng và chi tiết tinh tế cho sản phẩm.",
                    photo: null,
                    href: "",
                  },
                ],
              }),
            ],
            column2: [
              testimonials("fa-home-testimonials", {
                columns: "1",
                headingStyle: "serif",
                layout: "grid",
                title: "Khách hàng chia sẻ",
                items: [
                  {
                    quote:
                      "Chất liệu được mô tả chính xác và form dáng mặc vừa vặn.",
                    author: "Tên khách hàng",
                    role: "Khách hàng",
                    avatar: null,
                  },
                  {
                    quote:
                      "Đóng gói chỉn chu, quy trình đổi trả rõ ràng.",
                    author: "Tên khách hàng",
                    role: "Khách hàng",
                    avatar: null,
                  },
                ],
              }),
            ],
          },
        ),
        timeline("fa-home-timeline", {
          layout: "alternating",
          headingStyle: "serif",
          eyebrow: "Hành trình",
          title: "Từ xưởng nhỏ đến bộ sưu tập riêng",
          items: [
            {
              period: "Khởi đầu",
              title: "Bắt đầu với chất liệu tự nhiên",
              description:
                "Thử nghiệm chất liệu và phom dáng cho những sản phẩm đầu tiên.",
              image: null,
            },
            {
              period: "Hiện tại",
              title: "Hoàn thiện từng đường may",
              description:
                "Kiểm tra chi tiết trước khi gửi sản phẩm tới khách hàng.",
              image: null,
            },
          ],
        }),
        faq("fa-home-faq", {
          headingStyle: "serif",
          title: "Hỏi đáp về thời trang",
          categories: [
            {
              name: "Chọn size",
              items: [
                {
                  question: "Làm sao chọn đúng size?",
                  answer:
                    "Đối chiếu bảng thông số sản phẩm và liên hệ cửa hàng nếu cần tư vấn thêm.",
                },
              ],
            },
            {
              name: "Bảo quản",
              items: [
                {
                  question: "Cách bảo quản sản phẩm?",
                  answer:
                    "Tham khảo nhãn hướng dẫn trên sản phẩm hoặc liên hệ để được hướng dẫn.",
                },
              ],
            },
          ],
        }),
        contact("fa-home-contact", {
          headingStyle: "serif",
          title: "Ghé cửa hàng hoặc liên hệ",
        }),
      ],
      {
        primary: "#9f1239",
        accent: "#a16207",
        background: "#faf7f2",
        surface: "#ffffff",
        foreground: "#1c1917",
      },
    ),
    product: page("Mẫu trang sản phẩm Thời trang", [
      ...productCore("fa", "accordion"),
      story("fa-product-story", {
        eyebrow: "Về sản phẩm",
        title: "Chất liệu và câu chuyện phía sau",
        description:
          "Bổ sung thông tin về chất liệu, cách bảo quản và cảm hứng thiết kế.",
        imagePosition: "right",
        headingStyle: "serif",
        buttonLabel: "",
        buttonHref: "",
      }),
      ...productTail("fa"),
    ]),
    collection: page("Mẫu trang bộ sưu tập Thời trang", [
      promo("fa-collection-intro", {
        eyebrow: "Bộ sưu tập",
        title: "Bộ sưu tập được tuyển chọn",
        description:
          "Khám phá các sản phẩm theo phong cách và chất liệu bạn yêu thích.",
      }),
      productBlock("fa-collection-listing", "CollectionListing"),
      story("fa-collection-story", {
        eyebrow: "Cảm hứng",
        title: "Phong cách của mỗi mùa",
        description:
          "Mỗi bộ sưu tập là một cách kể câu chuyện qua hình ảnh và chất liệu.",
        headingStyle: "serif",
        imagePosition: "left",
        buttonLabel: "",
        buttonHref: "",
      }),
      testimonials("fa-collection-testimonials", {
        headingStyle: "serif",
        layout: "featured",
        columns: "3",
        title: "Khách hàng nói về bộ sưu tập",
      }),
    ]),
  },

  {
    id: "beauty",
    name: "Làm đẹp",
    description:
      "Tông hồng dịu với thẻ bo tròn, bố cục mềm mại, ưu tiên cảm nhận khách hàng và danh mục câu hỏi.",
    industry: "beauty",
    home: page(
      "Trang chủ Làm đẹp",
      [
        hero("be-home-hero", {
          eyebrow: "Chăm sóc mỗi ngày",
          title: "Vẻ đẹp tự nhiên, trọn vẹn cảm xúc",
          description:
            "Những sản phẩm được chọn lọc cho thói quen chăm sóc da và làm đẹp nhẹ nhàng.",
          buttonLabel: "Khám phá sản phẩm",
          buttonHref: "/collections/all",
        }),
        stats("be-home-stats", {
          variant: "tinted",
          columns: "3",
          headingStyle: "serif",
          title: "Cam kết chăm sóc",
          description:
            "Thay bằng giá trị thực tế của cửa hàng bạn muốn khách hàng ghi nhớ.",
          items: [
            {
              icon: "leaf",
              value: "Dịu nhẹ",
              label: "Chăm sóc",
              note: "Lựa chọn phù hợp thói quen",
            },
            {
              icon: "heart",
              value: "Tận tình",
              label: "Tư vấn",
              note: "Lắng nghe làn da và nhu cầu",
            },
            {
              icon: "sparkles",
              value: "Chọn lọc",
              label: "Sản phẩm",
              note: "Thông tin nguồn gốc rõ ràng",
            },
          ],
        }),
        categoryGrid("be-home-categories", "Danh mục sản phẩm", 6),
        productGrid("be-home-products", "Sản phẩm được yêu thích", 6),
        story("be-home-story", {
          eyebrow: "Câu chuyện",
          title: "Chăm sóc bắt đầu từ sự thấu hiểu",
          description:
            "Chúng tôi tin rằng thói quen làm đẹp tốt nhất là thói quen bạn thấy thoải mái.",
          quote: "Hãy lắng nghe cơ thể và làn da của mình mỗi ngày.",
          signature: "Đội ngũ cửa hàng",
          imagePosition: "right",
          headingStyle: "serif",
        }),
        testimonials("be-home-testimonials", {
          layout: "featured",
          columns: "3",
          headingStyle: "serif",
          title: "Khách hàng chia sẻ",
          description:
            "Thay bằng đánh giá thật từ khách hàng; không nên bịa đặt nội dung.",
        }),
        grid(
          "be-home-support",
          "halves",
          {
            column1: [
              team("be-home-team", {
                columns: "2",
                headingStyle: "serif",
                title: "Đội ngũ tư vấn",
                members: [
                  {
                    name: "Nguyễn Minh Anh",
                    role: "Chuyên viên tư vấn",
                    bio: "Lắng nghe nhu cầu và gợi ý sản phẩm phù hợp với thói quen sử dụng.",
                    photo: null,
                    href: "",
                  },
                  {
                    name: "Trần Thu Hà",
                    role: "Nội dung & chăm sóc",
                    bio: "Chia sẻ hướng dẫn sử dụng và bảo quản sản phẩm rõ ràng.",
                    photo: null,
                    href: "",
                  },
                ],
              }),
            ],
            column2: [
              faq("be-home-faq", {
                headingStyle: "serif",
                title: "Hỏi đáp về sản phẩm",
                categories: [
                  {
                    name: "Sử dụng",
                    items: [
                      {
                        question: "Làm sao chọn sản phẩm phù hợp?",
                        answer:
                          "Xem thông tin sản phẩm hoặc liên hệ để được tư vấn theo nhu cầu.",
                      },
                    ],
                  },
                  {
                    name: "Thành phần",
                    items: [
                      {
                        question: "Thông tin thành phần được xem ở đâu?",
                        answer:
                          "Thông tin chi tiết được hiển thị tại trang sản phẩm và trên bao bì.",
                      },
                    ],
                  },
                ],
              }),
            ],
          },
        ),
        contact("be-home-contact", {
          headingStyle: "serif",
          title: "Cần tư vấn thêm?",
        }),
      ],
      {
        primary: "#9d174d",
        accent: "#a16207",
        background: "#fdf4f7",
        surface: "#ffffff",
        foreground: "#3b0a20",
      },
    ),
    product: page("Mẫu trang sản phẩm Làm đẹp", [
      ...productCore("be", "highlights"),
      testimonials("be-product-testimonials", {
        headingStyle: "serif",
        layout: "featured",
        columns: "3",
        title: "Cảm nhận về sản phẩm",
        items: [
          {
            quote:
              "Thay bằng đánh giá thật của khách hàng sau khi sử dụng sản phẩm.",
            author: "Tên khách hàng",
            role: "Khách hàng",
            avatar: null,
          },
        ],
      }),
      faq("be-product-faq", {
        headingStyle: "serif",
        title: "Hỏi đáp nhanh",
      }),
      ...productTail("be"),
    ]),
    collection: page("Mẫu trang bộ sưu tập Làm đẹp", [
      promo("be-collection-intro", {
        eyebrow: "Bộ sưu tập",
        title: "Gợi ý chăm sóc cho bạn",
        description:
          "Khám phá các sản phẩm được phân loại theo nhu cầu và thói quen sử dụng.",
      }),
      productBlock("be-collection-listing", "CollectionListing"),
      stats("be-collection-stats", {
        variant: "tinted",
        columns: "3",
        title: "Cam kết của cửa hàng",
      }),
      faq("be-collection-faq", {
        headingStyle: "serif",
        title: "Hỏi đáp về bộ sưu tập",
      }),
    ]),
  },

  {
    id: "interior",
    name: "Nội thất",
    description:
      "Tông đất ấm, chữ có chân và bố cục cân bằng với câu chuyện, đội ngũ, mốc thời gian và tư vấn không gian.",
    industry: "interior",
    home: page(
      "Trang chủ Nội thất",
      [
        hero("in-home-hero", {
          eyebrow: "Không gian sống",
          title: "Nội thất ấm áp cho tổ ấm của bạn",
          description:
            "Những món đồ cân bằng giữa công năng, chất liệu và cảm giác dễ chịu mỗi ngày.",
          buttonLabel: "Khám phá sản phẩm",
          buttonHref: "/collections/all",
        }),
        story("in-home-story", {
          eyebrow: "Câu chuyện",
          title: "Không gian phản ánh người sống trong đó",
          description:
            "Chúng tôi chọn những sản phẩm có đường nét gọn gàng, dễ kết hợp và bền bỉ theo thời gian.",
          quote: "Một không gian tốt là nơi bạn muốn trở về mỗi ngày.",
          signature: "Đội ngũ thiết kế",
          imagePosition: "left",
          headingStyle: "serif",
        }),
        stats("in-home-stats", {
          variant: "cards",
          columns: "4",
          headingStyle: "serif",
          title: "Giá trị thiết kế",
          items: [
            {
              icon: "leaf",
              value: "Tinh tế",
              label: "Đường nét",
              note: "Gọn gàng và dễ phối hợp",
            },
            {
              icon: "shield",
              value: "Bền bỉ",
              label: "Chất liệu",
              note: "Phù hợp sử dụng hằng ngày",
            },
            {
              icon: "sparkles",
              value: "Cân bằng",
              label: "Công năng",
              note: "Hài hòa giữa đẹp và tiện dụng",
            },
            {
              icon: "heart",
              value: "Gần gũi",
              label: "Cảm giác",
              note: "Ấm áp trong mỗi không gian",
            },
          ],
        }),
        categoryGrid("in-home-categories", "Danh mục không gian", 4),
        productGrid("in-home-products", "Sản phẩm nổi bật", 6),
        timeline("in-home-timeline", {
          layout: "alternating",
          headingStyle: "serif",
          eyebrow: "Hành trình",
          title: "Từng bước hoàn thiện không gian",
          items: [
            {
              period: "Khởi đầu",
              title: "Tìm hiểu chất liệu và công năng",
              description:
                "Lựa chọn chất liệu bền bỉ, dễ chăm sóc cho nhịp sống hằng ngày.",
              image: null,
            },
            {
              period: "Hiện tại",
              title: "Đồng hành cùng khách hàng",
              description:
                "Tư vấn bố trí sản phẩm phù hợp với diện tích và thói quen sử dụng.",
              image: null,
            },
          ],
        }),
        grid(
          "in-home-care",
          "halves",
          {
            column1: [
              team("in-home-team", {
                columns: "2",
                headingStyle: "serif",
                title: "Đội ngũ thiết kế",
                members: [
                  {
                    name: "Nguyễn Minh Anh",
                    role: "Nhà thiết kế không gian",
                    bio: "Lắng nghe nhu cầu và gợi ý bố trí phù hợp diện tích.",
                    photo: null,
                    href: "",
                  },
                  {
                    name: "Lê Quốc Bảo",
                    role: "Tư vấn sản phẩm",
                    bio: "Hướng dẫn chọn chất liệu và cách chăm sóc sản phẩm.",
                    photo: null,
                    href: "",
                  },
                ],
              }),
            ],
            column2: [
              faq("in-home-faq", {
                headingStyle: "serif",
                title: "Hỏi đáp về nội thất",
                categories: [
                  {
                    name: "Tư vấn không gian",
                    items: [
                      {
                        question: "Có hỗ trợ chọn sản phẩm theo diện tích không?",
                        answer:
                          "Cửa hàng có thể tư vấn qua thông tin không gian và nhu cầu sử dụng của bạn.",
                      },
                    ],
                  },
                  {
                    name: "Giao nhận & lắp đặt",
                    items: [
                      {
                        question: "Sản phẩm được giao như thế nào?",
                        answer:
                          "Thông tin giao nhận và lắp đặt được thông báo khi xác nhận đơn hàng.",
                      },
                    ],
                  },
                ],
              }),
            ],
          },
        ),
        testimonials("in-home-testimonials", {
          columns: "3",
          headingStyle: "serif",
          title: "Khách hàng chia sẻ",
        }),
        contact("in-home-contact", {
          headingStyle: "serif",
          title: "Trao đổi về không gian của bạn",
        }),
      ],
      {
        primary: "#3f6212",
        accent: "#9a3412",
        background: "#f5f2ea",
        surface: "#fffdf7",
        foreground: "#1c1917",
      },
    ),
    product: page("Mẫu trang sản phẩm Nội thất", [
      ...productCore("in", "grouped"),
      contact("in-product-contact", {
        headingStyle: "serif",
        title: "Cần tư vấn kích thước và chất liệu?",
        description:
          "Liên hệ cửa hàng để trao đổi về không gian và nhu cầu sử dụng.",
        buttonLabel: "Xem trang liên hệ",
        buttonHref: "/contact",
      }),
      ...productTail("in"),
    ]),
    collection: page("Mẫu trang bộ sưu tập Nội thất", [
      promo("in-collection-intro", {
        eyebrow: "Bộ sưu tập",
        title: "Bộ sưu tập cho từng không gian",
        description:
          "Khám phá các sản phẩm được phân loại theo khu vực và phong cách sống.",
      }),
      productBlock("in-collection-listing", "CollectionListing"),
      timeline("in-collection-timeline", {
        headingStyle: "serif",
        title: "Quy trình làm việc",
        items: [
          {
            period: "Bước một",
            title: "Trao đổi nhu cầu",
            description:
              "Xác định không gian, phong cách và ngân sách dự kiến của bạn.",
            image: null,
          },
          {
            period: "Bước tiếp theo",
            title: "Chọn sản phẩm phù hợp",
            description:
              "Đề xuất lựa chọn cân bằng giữa công năng và thẩm mỹ.",
            image: null,
          },
        ],
      }),
      testimonials("in-collection-testimonials", {
        headingStyle: "serif",
        title: "Khách hàng chia sẻ",
      }),
    ]),
  },

  {
    id: "food",
    name: "Thực phẩm",
    description:
      "Tông cam đỏ ấm áp, bố cục gần gũi với danh mục sản phẩm, ưu đãi, cảm nhận khách hàng và liên hệ nhanh.",
    industry: "food",
    home: page(
      "Trang chủ Thực phẩm",
      [
        hero("fo-home-hero", {
          eyebrow: "Hương vị mỗi ngày",
          title: "Thực phẩm tươi ngon cho bữa ăn trọn vẹn",
          description:
            "Lựa chọn nguyên liệu và sản phẩm ăn uống được tuyển chọn cho gia đình bạn.",
          buttonLabel: "Xem sản phẩm",
          buttonHref: "/collections/all",
        }),
        categoryGrid("fo-home-categories", "Danh mục món", 6),
        productGrid("fo-home-products", "Sản phẩm nổi bật", 6),
        benefits("fo-home-benefits", [
          {
            icon: "leaf",
            title: "Tuyển chọn nguyên liệu",
            description: "Thông tin nguồn gốc rõ ràng",
          },
          {
            icon: "package",
            title: "Đóng gói cẩn thận",
            description: "Giữ trọn hương vị khi giao đến nhà",
          },
          {
            icon: "truck",
            title: "Giao hàng thuận tiện",
            description: "Theo chính sách vận chuyển của cửa hàng",
          },
          {
            icon: "headphones",
            title: "Hỗ trợ tận tình",
            description: "Sẵn sàng giải đáp khi bạn cần",
          },
        ]),
        stats("fo-home-stats", {
          variant: "inline",
          columns: "4",
          headingStyle: "sans",
          title: "Cam kết từ cửa hàng",
          items: [
            {
              icon: "leaf",
              value: "Tươi mới",
              label: "Nguyên liệu",
              note: "Thông tin rõ ràng",
            },
            {
              icon: "package",
              value: "Chỉn chu",
              label: "Đóng gói",
              note: "Giữ gìn khi vận chuyển",
            },
            {
              icon: "truck",
              value: "Nhanh chóng",
              label: "Vận chuyển",
              note: "Theo chính sách cửa hàng",
            },
            {
              icon: "heart",
              value: "Tận tâm",
              label: "Phục vụ",
              note: "Đồng hành mỗi ngày",
            },
          ],
        }),
        story("fo-home-story", {
          eyebrow: "Câu chuyện",
          title: "Mỗi bữa ăn đều đáng để chăm chút",
          description:
            "Chúng tôi chọn những sản phẩm dễ dùng, tiện lợi và phù hợp với bữa ăn gia đình Việt.",
          quote: "Ngon không chỉ ở hương vị mà còn ở sự an tâm.",
          signature: "Đội ngũ cửa hàng",
          imagePosition: "right",
        }),
        testimonials("fo-home-testimonials", {
          headingStyle: "sans",
          title: "Khách hàng chia sẻ",
          description:
            "Thay bằng đánh giá thật từ khách hàng; không nên bịa đặt nội dung.",
        }),
        grid(
          "fo-home-info",
          "halves",
          {
            column1: [
              team("fo-home-team", {
                columns: "2",
                title: "Đội ngũ bếp và cửa hàng",
                members: [
                  {
                    name: "Nguyễn Minh Anh",
                    role: "Phụ trách tuyển chọn",
                    bio: "Kiểm tra thông tin sản phẩm và nguồn cung trước khi nhập hàng.",
                    photo: null,
                    href: "",
                  },
                  {
                    name: "Lê Quốc Bảo",
                    role: "Chăm sóc khách hàng",
                    bio: "Hướng dẫn bảo quản và sử dụng sản phẩm phù hợp.",
                    photo: null,
                    href: "",
                  },
                ],
              }),
            ],
            column2: [
              faq("fo-home-faq", {
                title: "Hỏi đáp về thực phẩm",
                categories: [
                  {
                    name: "Bảo quản",
                    items: [
                      {
                        question: "Cách bảo quản sản phẩm?",
                        answer:
                          "Xem hướng dẫn trên bao bì hoặc liên hệ cửa hàng để được tư vấn thêm.",
                      },
                    ],
                  },
                  {
                    name: "Đặt hàng",
                    items: [
                      {
                        question: "Có thể đặt nhiều sản phẩm cùng lúc?",
                        answer:
                          "Bạn có thể thêm nhiều sản phẩm vào giỏ trước khi xác nhận đơn hàng.",
                      },
                    ],
                  },
                ],
              }),
            ],
          },
        ),
        contact("fo-home-contact", {
          title: "Cần hỗ trợ đặt hàng?",
        }),
      ],
      {
        primary: "#b91c1c",
        accent: "#92400e",
        background: "#fff7ed",
        surface: "#ffffff",
        foreground: "#1c1917",
      },
    ),
    product: page("Mẫu trang sản phẩm Thực phẩm", [
      ...productCore("fo", "grouped"),
      story("fo-product-story", {
        eyebrow: "Về sản phẩm",
        title: "Nguồn gốc và hướng dẫn sử dụng",
        description:
          "Thay bằng thông tin thật về nguyên liệu, quy trình và cách dùng sản phẩm.",
        imagePosition: "left",
        buttonLabel: "",
        buttonHref: "",
      }),
      ...productTail("fo"),
    ]),
    collection: page("Mẫu trang bộ sưu tập Thực phẩm", [
      promo("fo-collection-intro", {
        eyebrow: "Bộ sưu tập",
        title: "Chọn món cho bữa ăn của gia đình",
        description:
          "Danh sách sản phẩm hiện có tại cửa hàng, cập nhật theo catalog.",
      }),
      productBlock("fo-collection-listing", "CollectionListing"),
      testimonials("fo-collection-testimonials", {
        title: "Khách hàng chia sẻ",
      }),
      faq("fo-collection-faq", {
        title: "Câu hỏi thường gặp",
      }),
    ]),
  },

  {
    id: "legacy",
    name: "Bố cục cổ điển (nâng cấp)",
    description:
      "Nâng cấp bố cục quen thuộc với nhịp khoảng trắng rõ ràng, thêm khối nội dung mới và giữ bảng màu mặc định của cửa hàng.",
    industry: "general",
    home: page(
      "Trang chủ",
      [
        hero("lg-home-hero", {
          eyebrow: "Bộ sưu tập mới",
          title: "Phong cách của riêng bạn",
          description: "Khám phá các sản phẩm mới nhất tại cửa hàng.",
          buttonLabel: "Xem sản phẩm",
          buttonHref: "/collections/all",
        }),
        categoryGrid("lg-home-categories", "Danh mục sản phẩm", 6),
        productGrid("lg-home-products", "Sản phẩm nổi bật", 8),
        benefits("lg-home-benefits", [
          {
            icon: "truck",
            title: "Giao hàng nhanh",
            description: "Giao hàng toàn quốc theo chính sách cửa hàng",
          },
          {
            icon: "shield",
            title: "Sản phẩm chính hãng",
            description: "Bảo hành và hỗ trợ theo chính sách",
          },
          {
            icon: "refresh",
            title: "Đổi trả linh hoạt",
            description: "Theo điều kiện đổi trả của cửa hàng",
          },
          {
            icon: "headphones",
            title: "Hỗ trợ tận tình",
            description: "Tư vấn trước và sau khi mua",
          },
        ]),
        story("lg-home-story", {
          eyebrow: "Giới thiệu",
          title: "Nâng cấp trải nghiệm mua sắm",
          description:
            "Bố cục quen thuộc được làm mới với nhịp khoảng trắng rõ ràng và các khối nội dung dễ tùy chỉnh.",
          quote: "Giữ những gì khách hàng quen thuộc, thêm những gì giúp mua sắm tốt hơn.",
          signature: "Đội ngũ cửa hàng",
          imagePosition: "left",
          headingStyle: "sans",
        }),
        grid(
          "lg-home-social",
          "halves",
          {
            column1: [
              team("lg-home-team", {
                columns: "2",
                headingStyle: "sans",
                title: "Đội ngũ cửa hàng",
                members: [
                  {
                    name: "Nguyễn Minh Anh",
                    role: "Quản lý cửa hàng",
                    bio: "Phụ trách vận hành và chăm sóc trải nghiệm khách hàng.",
                    photo: null,
                    href: "",
                  },
                  {
                    name: "Trần Thu Hà",
                    role: "Nội dung & hình ảnh",
                    bio: "Cập nhật thông tin sản phẩm và câu chuyện thương hiệu.",
                    photo: null,
                    href: "",
                  },
                ],
              }),
            ],
            column2: [
              testimonials("lg-home-testimonials", {
                columns: "1",
                headingStyle: "sans",
                layout: "grid",
                title: "Khách hàng chia sẻ",
                items: [
                  {
                    quote:
                      "Sản phẩm được đóng gói cẩn thận, đội ngũ tư vấn phản hồi rõ ràng.",
                    author: "Tên khách hàng",
                    role: "Khách hàng",
                    avatar: null,
                  },
                  {
                    quote: "Trải nghiệm mua sắm thuận tiện và dễ theo dõi đơn hàng.",
                    author: "Tên khách hàng",
                    role: "Khách hàng",
                    avatar: null,
                  },
                ],
              }),
            ],
          },
        ),
        policy("lg-home-policy", {
          title: "Chính sách mua hàng",
          headingStyle: "sans",
        }),
        faq("lg-home-faq", {
          title: "Câu hỏi thường gặp",
        }),
        contact("lg-home-contact", {
          title: "Liên hệ với cửa hàng",
        }),
      ],
      {
        primary: "#2563eb",
        accent: "#d97706",
        background: "#f7f8fa",
        surface: "#ffffff",
        foreground: "#0f172a",
      },
    ),
    product: page("Mẫu trang sản phẩm", [
      ...productCore("lg", "tabs"),
      story("lg-product-story", {
        eyebrow: "Thông tin thêm",
        title: "Câu chuyện về sản phẩm",
        description:
          "Bổ sung thông tin về chất liệu, quy trình và cách sử dụng sản phẩm.",
        imagePosition: "right",
        buttonLabel: "",
        buttonHref: "",
      }),
      ...productTail("lg"),
    ]),
    collection: page("Mẫu trang bộ sưu tập", [
      richText(
        "lg-collection-intro",
        "Bộ sưu tập sản phẩm",
        "Danh sách sản phẩm bên dưới được cập nhật theo catalog của cửa hàng.",
      ),
      productBlock("lg-collection-listing", "CollectionListing"),
      faq("lg-collection-faq", {
        title: "Câu hỏi thường gặp",
      }),
    ]),
  },
];

export const legacyLayoutPreset = extraPresets.find((preset) => preset.id === "legacy")!;
