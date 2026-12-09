import type { Config } from "@puckeditor/core";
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
import IconCard from "@/page-builder/components/IconCard";
import GridSection from "@/page-builder/components/GridSection";
import type { CampaignBannerProps, SitePageProps, SitePageRootProps } from "@/page-builder/types";

/**
 * Server-safe config for `<Render>`. Client blocks are wrapped so Puck's
 * editor-only `puck` prop (which contains functions) never crosses the
 * server/client boundary, and the editor config keeps the rich fields.
 */
export const sitePageRenderConfig: Config<SitePageProps, SitePageRootProps> = {
  components: {
    HeroSection: {
      render: ({ eyebrow, title, description, buttonLabel, buttonHref, image }) => (
        <HeroSection
          eyebrow={eyebrow}
          title={title}
          description={description}
          buttonLabel={buttonLabel}
          buttonHref={buttonHref}
          image={image}
        />
      ),
    },
    RichTextSection: {
      render: ({ title, content }) => <RichTextSection title={title} content={content} />,
    },
    ImageSection: {
      render: ({ image, caption }) => <ImageSection image={image} caption={caption} />,
    },
    ProductGrid: {
      render: ({ title, source, categorySlug, limit }) => (
        <ProductGrid title={title} source={source} categorySlug={categorySlug} limit={limit} />
      ),
    },
    CategoryGrid: {
      render: ({ title, limit }) => <CategoryGrid title={title} limit={limit} />,
    },
    BenefitsSection: {
      render: ({ title, items }) => <BenefitsSection title={title} items={items} />,
    },
    ProductSearch: {
      render: ({ title, placeholder, limit }) => (
        <ProductSearch title={title} placeholder={placeholder} limit={limit} />
      ),
    },
    FaqSection: {
      render: ({ title, openFirst, items }) => (
        <FaqSection title={title} openFirst={openFirst} items={items} />
      ),
    },
    ImageGallery: {
      render: ({ title, images, layout, ratio }) => (
        <ImageGallery title={title} images={images} layout={layout} ratio={ratio} />
      ),
    },
    PromoBanner: {
      render: ({ title, description, buttonLabel, buttonHref, image, align }) => (
        <PromoBanner
          title={title}
          description={description}
          buttonLabel={buttonLabel}
          buttonHref={buttonHref}
          image={image}
          align={align}
        />
      ),
    },
    CampaignBanner: {
      render: (props: CampaignBannerProps) => (
        <CampaignBanner
          layout={props.layout}
          align={props.align}
          ratio={props.ratio}
          slides={props.slides}
        />
      ),
    },
    IconCard: {
      render: ({ icon, iconImage, title, description, href }) => (
        <IconCard
          icon={icon}
          iconImage={iconImage}
          title={title}
          description={description}
          href={href}
        />
      ),
    },    GridSection: {
      fields: {
        column1: { type: "slot" },
        column2: { type: "slot" },
        column3: { type: "slot" },
        column4: { type: "slot" },
      },
      render: (props) => <GridSection {...props} />,
    },
  },
};