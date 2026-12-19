import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BenefitsSection from "@/page-builder/components/BenefitsSection";
import CampaignBanner from "@/page-builder/components/CampaignBanner";
import FaqSection from "@/page-builder/components/FaqSection";
import HeroSection from "@/page-builder/components/HeroSection";
import ImageGallery from "@/page-builder/components/ImageGallery";
import ContactSection from "@/page-builder/extra/blocks/ContactSection";
import FaqCategories from "@/page-builder/extra/blocks/FaqCategories";
import PolicySection from "@/page-builder/extra/blocks/PolicySection";
import StatsSection from "@/page-builder/extra/blocks/StatsSection";
import TeamSection from "@/page-builder/extra/blocks/TeamSection";
import TestimonialsSection from "@/page-builder/extra/blocks/TestimonialsSection";
import TimelineSection from "@/page-builder/extra/blocks/TimelineSection";

describe("page-builder default collections", () => {
  it("renders omitted or malformed array/object props on the server without crashing", () => {
    expect(renderToString(<CampaignBanner slides={undefined as never} />)).toContain(
      "Banner chiến dịch chưa có slide nào.",
    );
    expect(renderToString(<CampaignBanner slides={{} as never} />)).toContain(
      "Banner chiến dịch chưa có slide nào.",
    );
    expect(
      renderToString(
        <CampaignBanner slides={[null, {}, { id: "valid", title: "Slide hợp lệ" }] as never} />,
      ),
    ).toContain("Slide hợp lệ");

    expect(
      renderToString(<BenefitsSection title="Lợi ích" items={undefined as never} />),
    ).toContain("Lợi ích");
    expect(renderToString(<FaqSection title="FAQ" items={null as never} />)).toContain(
      "Chưa có câu hỏi nào.",
    );
    expect(renderToString(<ImageGallery title="Ảnh" images={{} as never} />)).toContain(
      "Chưa có ảnh nào.",
    );
    expect(renderToString(<HeroSection title="Hero" image={{} as never} />)).toContain("Hero");

    expect(
      renderToString(<ContactSection title="Liên hệ" channels={undefined as never} />),
    ).toContain("Chưa có kênh liên hệ nào.");
    expect(
      renderToString(<PolicySection title="Chính sách" sections={null as never} />),
    ).toContain("Chưa có nội dung chính sách.");
    expect(renderToString(<StatsSection title="Số liệu" items={{} as never} />)).toContain(
      "Chưa có số liệu nào.",
    );
    expect(renderToString(<TeamSection title="Đội ngũ" members={undefined as never} />)).toContain(
      "Chưa có thành viên nào.",
    );
    expect(
      renderToString(<TestimonialsSection title="Cảm nhận" items={null as never} />),
    ).toContain("Chưa có chia sẻ nào từ khách hàng.");
    expect(
      renderToString(<TimelineSection title="Dòng thời gian" items={undefined as never} />),
    ).toContain("Chưa có mốc thời gian nào.");
    expect(renderToString(<FaqCategories categories={{} as never} />)).toContain(
      "Chưa có danh mục câu hỏi nào.",
    );
    expect(
      renderToString(
        <FaqCategories categories={[{ name: "Nhóm", items: undefined }] as never} />,
      ),
    ).toContain("Danh mục này chưa có câu hỏi.");
  });
});
