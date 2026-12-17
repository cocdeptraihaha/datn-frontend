import type { ComponentConfig } from "@puckeditor/core";
import StorySection from "./blocks/StorySection";
import TeamSection from "./blocks/TeamSection";
import ContactSection from "./blocks/ContactSection";
import PolicySection from "./blocks/PolicySection";
import TimelineSection from "./blocks/TimelineSection";
import StatsSection from "./blocks/StatsSection";
import TestimonialsSection from "./blocks/TestimonialsSection";
import FaqCategories from "./blocks/FaqCategories";
import {
  contentIconField,
  contentMediaField,
  headingStyleField,
} from "./fields";
import type {
  ContactSectionProps,
  FaqCategoriesProps,
  PolicySectionProps,
  StatsSectionProps,
  StorySectionProps,
  TeamSectionProps,
  TestimonialsSectionProps,
  TimelineSectionProps,
} from "./types";

export type ExtraEditorComponents = {
  StorySection: ComponentConfig<StorySectionProps>;
  TeamSection: ComponentConfig<TeamSectionProps>;
  ContactSection: ComponentConfig<ContactSectionProps>;
  PolicySection: ComponentConfig<PolicySectionProps>;
  TimelineSection: ComponentConfig<TimelineSectionProps>;
  StatsSection: ComponentConfig<StatsSectionProps>;
  TestimonialsSection: ComponentConfig<TestimonialsSectionProps>;
  FaqCategories: ComponentConfig<FaqCategoriesProps>;
};

export type ExtraRenderComponents = {
  StorySection: Pick<ComponentConfig<StorySectionProps>, "render">;
  TeamSection: Pick<ComponentConfig<TeamSectionProps>, "render">;
  ContactSection: Pick<ComponentConfig<ContactSectionProps>, "render">;
  PolicySection: Pick<ComponentConfig<PolicySectionProps>, "render">;
  TimelineSection: Pick<ComponentConfig<TimelineSectionProps>, "render">;
  StatsSection: Pick<ComponentConfig<StatsSectionProps>, "render">;
  TestimonialsSection: Pick<
    ComponentConfig<TestimonialsSectionProps>,
    "render"
  >;
  FaqCategories: Pick<ComponentConfig<FaqCategoriesProps>, "render">;
};

const columns23 = [
  { label: "2 cột", value: "2" },
  { label: "3 cột", value: "3" },
  { label: "4 cột", value: "4" },
];

export const extraEditorComponents: ExtraEditorComponents = {
  StorySection: {
    label: "Câu chuyện thương hiệu",
    fields: {
      eyebrow: { type: "text", label: "Nhãn nhỏ" },
      title: { type: "text", label: "Tiêu đề" },
      description: { type: "textarea", label: "Mô tả" },
      quote: { type: "textarea", label: "Trích dẫn" },
      signature: { type: "text", label: "Người ký" },
      image: contentMediaField,
      imagePosition: {
        type: "select",
        label: "Vị trí ảnh",
        options: [
          { label: "Bên trái", value: "left" },
          { label: "Bên phải", value: "right" },
        ],
      },
      buttonLabel: { type: "text", label: "Nhãn nút" },
      buttonHref: {
        type: "text",
        label: "Liên kết nút (nội bộ hoặc https://)",
      },
      headingStyle: headingStyleField,
    },
    defaultProps: {
      eyebrow: "Câu chuyện",
      title: "Chúng tôi tin vào những trải nghiệm trọn vẹn",
      description:
        "Kể câu chuyện về cửa hàng, hành trình và giá trị bạn mang đến cho khách hàng.",
      quote: "Mỗi sản phẩm đều được chọn lọc và gửi đi với sự tận tâm.",
      signature: "Đội ngũ cửa hàng",
      image: null,
      imagePosition: "left",
      buttonLabel: "Tìm hiểu thêm",
      buttonHref: "/about",
      headingStyle: "sans",
    },
    render: (props) => <StorySection {...props} />,
  },

  TeamSection: {
    label: "Đội ngũ",
    fields: {
      eyebrow: { type: "text", label: "Nhãn nhỏ" },
      title: { type: "text", label: "Tiêu đề" },
      description: { type: "textarea", label: "Mô tả" },
      columns: {
        type: "select",
        label: "Số cột",
        options: columns23.slice(0, 2),
      },
      headingStyle: headingStyleField,
      members: {
        type: "array",
        label: "Thành viên",
        arrayFields: {
          name: { type: "text", label: "Tên" },
          role: { type: "text", label: "Vai trò" },
          bio: { type: "textarea", label: "Giới thiệu" },
          photo: contentMediaField,
          href: {
            type: "text",
            label: "Liên kết hồ sơ (nội bộ hoặc https://)",
          },
        },
        defaultItemProps: {
          name: "Tên thành viên",
          role: "Vai trò",
          bio: "Giới thiệu ngắn về kinh nghiệm và chuyên môn.",
          photo: null,
          href: "",
        },
        getItemSummary: (item) => item.name || "Thành viên",
      },
    },
    defaultProps: {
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
    },
    render: (props) => <TeamSection {...props} />,
  },

  ContactSection: {
    label: "Liên hệ",
    fields: {
      eyebrow: { type: "text", label: "Nhãn nhỏ" },
      title: { type: "text", label: "Tiêu đề" },
      description: { type: "textarea", label: "Mô tả" },
      hours: { type: "text", label: "Giờ hoạt động" },
      note: { type: "textarea", label: "Ghi chú" },
      buttonLabel: { type: "text", label: "Nhãn nút" },
      buttonHref: {
        type: "text",
        label: "Liên kết nút (nội bộ hoặc https://)",
      },
      headingStyle: headingStyleField,
      channels: {
        type: "array",
        label: "Kênh liên hệ",
        arrayFields: {
          icon: contentIconField,
          label: { type: "text", label: "Nhãn" },
          value: { type: "textarea", label: "Nội dung" },
          href: {
            type: "text",
            label: "Liên kết (nội bộ hoặc https://)",
          },
          note: { type: "text", label: "Ghi chú" },
        },
        defaultItemProps: {
          icon: "map-pin",
          label: "Địa chỉ",
          value: "Địa chỉ cửa hàng của bạn",
          href: "",
          note: "",
        },
        getItemSummary: (item) => item.label || item.value || "Kênh liên hệ",
      },
    },
    defaultProps: {
      eyebrow: "Liên hệ",
      title: "Chúng tôi luôn sẵn sàng lắng nghe",
      description:
        "Để lại thông tin phù hợp hoặc ghé cửa hàng để được tư vấn trực tiếp.",
      hours: "Thứ 2 - Chủ nhật",
      note: "Thời gian phản hồi có thể thay đổi vào ngày lễ.",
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
    },
    render: (props) => <ContactSection {...props} />,
  },

  PolicySection: {
    label: "Chính sách",
    fields: {
      eyebrow: { type: "text", label: "Nhãn nhỏ" },
      title: { type: "text", label: "Tiêu đề" },
      intro: { type: "textarea", label: "Giới thiệu" },
      updatedLabel: { type: "text", label: "Nhãn cập nhật" },
      showToc: {
        type: "select",
        label: "Hiện mục lục",
        options: [
          { label: "Có", value: true },
          { label: "Không", value: false },
        ],
      },
      contactNote: { type: "textarea", label: "Ghi chú liên hệ" },
      contactLabel: { type: "text", label: "Nhãn nút liên hệ" },
      contactHref: {
        type: "text",
        label: "Liên kết liên hệ (nội bộ hoặc https://)",
      },
      headingStyle: headingStyleField,
      sections: {
        type: "array",
        label: "Các mục chính sách",
        arrayFields: {
          heading: { type: "text", label: "Tiêu đề mục" },
          body: { type: "textarea", label: "Nội dung" },
        },
        defaultItemProps: {
          heading: "Tên mục",
          body: "Nội dung chính sách.",
        },
        getItemSummary: (item) => item.heading || "Mục",
      },
    },
    defaultProps: {
      eyebrow: "Chính sách",
      title: "Chính sách cửa hàng",
      intro:
        "Các điều khoản áp dụng cho sản phẩm và dịch vụ tại cửa hàng của bạn.",
      updatedLabel: "Thông tin được cập nhật theo chính sách hiện hành",
      showToc: true,
      contactNote:
        "Nếu còn câu hỏi về chính sách, hãy liên hệ để được hướng dẫn chi tiết.",
      contactLabel: "Liên hệ",
      contactHref: "/contact",
      headingStyle: "sans",
      sections: [
        {
          heading: "Phạm vi áp dụng",
          body: "Chính sách áp dụng cho các đơn hàng đặt tại cửa hàng.",
        },
        {
          heading: "Quy trình xử lý",
          body: "Cửa hàng tiếp nhận yêu cầu, kiểm tra thông tin và phản hồi theo từng bước.",
        },
        {
          heading: "Hỗ trợ khách hàng",
          body: "Khách hàng có thể liên hệ trực tiếp để được hướng dẫn thêm.",
        },
      ],
    },
    render: (props) => <PolicySection {...props} />,
  },

  TimelineSection: {
    label: "Dòng thời gian",
    fields: {
      eyebrow: { type: "text", label: "Nhãn nhỏ" },
      title: { type: "text", label: "Tiêu đề" },
      description: { type: "textarea", label: "Mô tả" },
      layout: {
        type: "select",
        label: "Bố cục",
        options: [
          { label: "Dọc", value: "vertical" },
          { label: "Xen kẽ", value: "alternating" },
        ],
      },
      headingStyle: headingStyleField,
      items: {
        type: "array",
        label: "Mốc thời gian",
        arrayFields: {
          period: { type: "text", label: "Thời gian" },
          title: { type: "text", label: "Tiêu đề" },
          description: { type: "textarea", label: "Mô tả" },
          image: contentMediaField,
        },
        defaultItemProps: {
          period: "Thời gian",
          title: "Mốc quan trọng",
          description: "Mô tả sự kiện hoặc bước phát triển.",
          image: null,
        },
        getItemSummary: (item) => item.title || item.period || "Mốc",
      },
    },
    defaultProps: {
      eyebrow: "Hành trình",
      title: "Những dấu mốc đáng nhớ",
      description:
        "Ghi lại quá trình xây dựng cửa hàng, sản phẩm và cộng đồng khách hàng.",
      layout: "vertical",
      headingStyle: "sans",
      items: [
        {
          period: "Giai đoạn đầu",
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
    },
    render: (props) => <TimelineSection {...props} />,
  },

  StatsSection: {
    label: "Số liệu nổi bật",
    fields: {
      eyebrow: { type: "text", label: "Nhãn nhỏ" },
      title: { type: "text", label: "Tiêu đề" },
      description: { type: "textarea", label: "Mô tả" },
      variant: {
        type: "select",
        label: "Kiểu hiển thị",
        options: [
          { label: "Thẻ", value: "cards" },
          { label: "Gọn", value: "inline" },
          { label: "Nền màu", value: "tinted" },
        ],
      },
      columns: {
        type: "select",
        label: "Số cột",
        options: columns23,
      },
      headingStyle: headingStyleField,
      items: {
        type: "array",
        label: "Các số liệu",
        arrayFields: {
          icon: contentIconField,
          value: { type: "text", label: "Giá trị" },
          label: { type: "text", label: "Nhãn" },
          note: { type: "text", label: "Ghi chú" },
        },
        defaultItemProps: {
          icon: "sparkles",
          value: "Giá trị",
          label: "Nhãn số liệu",
          note: "",
        },
        getItemSummary: (item) => item.label || item.value || "Số liệu",
      },
    },
    defaultProps: {
      eyebrow: "Giá trị",
      title: "Điều chúng tôi cam kết",
      description:
        "Thay bằng những số liệu hoặc giá trị thực tế của cửa hàng bạn.",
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
    },
    render: (props) => <StatsSection {...props} />,
  },

  TestimonialsSection: {
    label: "Cảm nhận khách hàng",
    fields: {
      eyebrow: { type: "text", label: "Nhãn nhỏ" },
      title: { type: "text", label: "Tiêu đề" },
      description: { type: "textarea", label: "Mô tả" },
      layout: {
        type: "select",
        label: "Bố cục",
        options: [
          { label: "Lưới", value: "grid" },
          { label: "Nổi bật mục đầu", value: "featured" },
        ],
      },
      columns: {
        type: "select",
        label: "Số cột",
        options: [
          { label: "1 cột", value: "1" },
          { label: "2 cột", value: "2" },
          { label: "3 cột", value: "3" },
        ],
      },
      headingStyle: headingStyleField,
      items: {
        type: "array",
        label: "Chia sẻ",
        arrayFields: {
          quote: { type: "textarea", label: "Nội dung" },
          author: { type: "text", label: "Tên khách hàng" },
          role: { type: "text", label: "Vai trò / nguồn" },
          avatar: contentMediaField,
        },
        defaultItemProps: {
          quote: "Chia sẻ trải nghiệm của khách hàng về sản phẩm và dịch vụ.",
          author: "Tên khách hàng",
          role: "Khách hàng",
          avatar: null,
        },
        getItemSummary: (item) => item.author || "Khách hàng",
      },
    },
    defaultProps: {
      eyebrow: "Khách hàng nói gì",
      title: "Chia sẻ từ khách hàng",
      description:
        "Thêm những đánh giá thật từ khách hàng của bạn, không nên bịa đặt nội dung.",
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
          quote:
            "Trải nghiệm mua sắm thuận tiện và dễ theo dõi đơn hàng.",
          author: "Tên khách hàng",
          role: "Khách hàng",
          avatar: null,
        },
      ],
    },
    render: (props) => <TestimonialsSection {...props} />,
  },

  FaqCategories: {
    label: "FAQ theo danh mục",
    fields: {
      title: { type: "text", label: "Tiêu đề" },
      description: { type: "textarea", label: "Mô tả" },
      openFirst: {
        type: "select",
        label: "Mở sẵn câu hỏi đầu",
        options: [
          { label: "Có", value: true },
          { label: "Không", value: false },
        ],
      },
      headingStyle: headingStyleField,
      categories: {
        type: "array",
        label: "Danh mục câu hỏi",
        arrayFields: {
          name: { type: "text", label: "Tên danh mục" },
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
            getItemSummary: (item) => item.question || "Câu hỏi",
          },
        },
        defaultItemProps: {
          name: "Danh mục mới",
          items: [
            {
              question: "Câu hỏi mới",
              answer: "Nội dung trả lời.",
            },
          ],
        },
        getItemSummary: (item) => item.name || "Danh mục",
      },
    },
    defaultProps: {
      title: "Câu hỏi thường gặp",
      description:
        "Chọn danh mục phù hợp để xem nhanh câu trả lời cho từng chủ đề.",
      openFirst: true,
      headingStyle: "sans",
      categories: [
        {
          name: "Giao hàng",
          items: [
            {
              question: "Thời gian giao hàng như thế nào?",
              answer:
                "Thời gian giao hàng phụ thuộc khu vực; vui lòng xem chính sách vận chuyển của cửa hàng.",
            },
            {
              question: "Có thể theo dõi đơn hàng không?",
              answer:
                "Cửa hàng cung cấp thông tin cập nhật trạng thái đơn hàng sau khi xác nhận.",
            },
          ],
        },
        {
          name: "Đổi trả & bảo hành",
          items: [
            {
              question: "Khi nào được đổi trả?",
              answer:
                "Đổi trả áp dụng theo điều kiện được nêu trong chính sách đổi trả của cửa hàng.",
            },
            {
              question: "Làm sao để yêu cầu bảo hành?",
              answer:
                "Liên hệ bộ phận hỗ trợ và cung cấp thông tin đơn hàng để được hướng dẫn.",
            },
          ],
        },
      ],
    },
    render: (props) => <FaqCategories {...props} />,
  },
};

export const extraRenderComponents: ExtraRenderComponents = {
  StorySection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      quote,
      signature,
      image,
      imagePosition,
      buttonLabel,
      buttonHref,
      headingStyle,
    }) => (
      <StorySection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        quote={quote}
        signature={signature}
        image={image}
        imagePosition={imagePosition}
        buttonLabel={buttonLabel}
        buttonHref={buttonHref}
        headingStyle={headingStyle}
      />
    ),
  },
  TeamSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      members,
      columns,
      headingStyle,
    }) => (
      <TeamSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        members={members}
        columns={columns}
        headingStyle={headingStyle}
      />
    ),
  },
  ContactSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      channels,
      hours,
      note,
      buttonLabel,
      buttonHref,
      headingStyle,
    }) => (
      <ContactSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        channels={channels}
        hours={hours}
        note={note}
        buttonLabel={buttonLabel}
        buttonHref={buttonHref}
        headingStyle={headingStyle}
      />
    ),
  },
  PolicySection: {
    render: ({
      id,
      eyebrow,
      title,
      intro,
      updatedLabel,
      showToc,
      sections,
      contactNote,
      contactLabel,
      contactHref,
      headingStyle,
    }) => (
      <PolicySection
        id={id}
        eyebrow={eyebrow}
        title={title}
        intro={intro}
        updatedLabel={updatedLabel}
        showToc={showToc}
        sections={sections}
        contactNote={contactNote}
        contactLabel={contactLabel}
        contactHref={contactHref}
        headingStyle={headingStyle}
      />
    ),
  },
  TimelineSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      items,
      layout,
      headingStyle,
    }) => (
      <TimelineSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        items={items}
        layout={layout}
        headingStyle={headingStyle}
      />
    ),
  },
  StatsSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      items,
      variant,
      columns,
      headingStyle,
    }) => (
      <StatsSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        items={items}
        variant={variant}
        columns={columns}
        headingStyle={headingStyle}
      />
    ),
  },
  TestimonialsSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      items,
      layout,
      columns,
      headingStyle,
    }) => (
      <TestimonialsSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        items={items}
        layout={layout}
        columns={columns}
        headingStyle={headingStyle}
      />
    ),
  },
  FaqCategories: {
    render: ({ id, title, description, openFirst, categories, headingStyle }) => (
      <FaqCategories
        id={id}
        title={title}
        description={description}
        openFirst={openFirst}
        categories={categories}
        headingStyle={headingStyle}
      />
    ),
  },
};
