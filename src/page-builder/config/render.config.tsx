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
import SplitHeroSection from "@/page-builder/components/SplitHeroSection";
import CategoryShowcase from "@/page-builder/components/CategoryShowcase";
import IconCard from "@/page-builder/components/IconCard";
import GridSection from "@/page-builder/components/GridSection";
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
import { gridStickyColumnOptions } from "@/page-builder/components/grid-layout";
import { blockStyleFields } from "@/page-builder/components/block-style";
import { extraRenderComponents } from "@/page-builder/extra/render";
import type { ExtraProps } from "@/page-builder/extra/types";
import type {
  CampaignBannerProps,
  CategoryShowcaseProps,
  CollectionListingProps,
  SplitHeroSectionProps,
  ProductDescriptionProps,
  ProductGalleryProps,
  ProductHeadingProps,
  ProductPriceProps,
  ProductPurchaseProps,
  ProductRelatedProps,
  ProductReviewsProps,
  ProductSpecsProps,
  ProductVariantsProps,
  SitePageProps,
  SitePageRootProps,
} from "@/page-builder/types";

type SitePageRenderProps = SitePageProps & ExtraProps;

const renderGridColumnSpanField = (label: string) => ({
  type: "object" as const,
  label,
  objectFields: {
    mobile: { type: "number" as const, label: "Điện thoại", min: 1, max: 12 },
    tablet: { type: "number" as const, label: "Máy tính bảng", min: 1, max: 12 },
    desktop: { type: "number" as const, label: "Máy tính", min: 1, max: 12 },
  },
});

const renderGridSpansField = {
  type: "object" as const,
  label: "Độ rộng cột",
  objectFields: {
    column1: renderGridColumnSpanField("Cột 1"),
    column2: renderGridColumnSpanField("Cột 2"),
    column3: renderGridColumnSpanField("Cột 3"),
    column4: renderGridColumnSpanField("Cột 4"),
  },
};

export const sitePageRenderConfig: Config<SitePageRenderProps, SitePageRootProps> = {
  components: {
    ...(extraRenderComponents as unknown as Config<SitePageRenderProps, SitePageRootProps>["components"]),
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
    SplitHeroSection: {
      render: ({
        eyebrow,
        title,
        description,
        buttonLabel,
        buttonHref,
        image,
        imagePosition,
        imageRatio,
        objectPosition,
      }: SplitHeroSectionProps) => (
        <SplitHeroSection
          eyebrow={eyebrow}
          title={title}
          description={description}
          buttonLabel={buttonLabel}
          buttonHref={buttonHref}
          image={image}
          imagePosition={imagePosition}
          imageRatio={imageRatio}
          objectPosition={objectPosition}
        />
      ),
    },
    CategoryShowcase: {
      render: ({ eyebrow, title, items }: CategoryShowcaseProps) => (
        <CategoryShowcase eyebrow={eyebrow} title={title} items={items} />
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
    },
    GridSection: {
      fields: {
        spans: renderGridSpansField,
        stickyColumn: {
          type: "select",
          label: "Ghim cột trên máy tính",
          options: gridStickyColumnOptions,
        },
        column1: { type: "slot" },
        column2: { type: "slot" },
        column3: { type: "slot" },
        column4: { type: "slot" },
      },
      render: (props) => <GridSection {...props} />,
    },
    ProductGallery: {
      fields: { ...blockStyleFields },
      render: ({
        title,
        layout,
        aspectRatio,
        showThumbnails,
        showZoom,
        spacing,
        alignment,
        size,
        color,
        visibility,
      }: ProductGalleryProps) => (
        <ProductGallery
          title={title}
          layout={layout}
          aspectRatio={aspectRatio}
          showThumbnails={showThumbnails}
          showZoom={showZoom}
          spacing={spacing}
          alignment={alignment}
          size={size}
          color={color}
          visibility={visibility}
        />
      ),
    },
    ProductHeading: {
      fields: { ...blockStyleFields },
      render: ({
        eyebrow,
        alignment,
        headingLevel,
        showBrand,
        showRating,
        showSku,
        spacing,
        size,
        color,
        visibility,
      }: ProductHeadingProps) => (
        <ProductHeading
          eyebrow={eyebrow}
          alignment={alignment}
          headingLevel={headingLevel}
          showBrand={showBrand}
          showRating={showRating}
          showSku={showSku}
          spacing={spacing}
          size={size}
          color={color}
          visibility={visibility}
        />
      ),
    },
    ProductPrice: {
      fields: { ...blockStyleFields },
      render: ({
        alignment,
        showCompareAt,
        showDiscountBadge,
        showTaxNote,
        spacing,
        size,
        color,
        visibility,
      }: ProductPriceProps) => (
        <ProductPrice
          alignment={alignment}
          showCompareAt={showCompareAt}
          showDiscountBadge={showDiscountBadge}
          showTaxNote={showTaxNote}
          spacing={spacing}
          size={size}
          color={color}
          visibility={visibility}
        />
      ),
    },
    ProductVariants: {
      fields: { ...blockStyleFields },
      render: ({
        title,
        selectorStyle,
        showStock,
        showLabels,
        spacing,
        alignment,
        size,
        color,
        visibility,
      }: ProductVariantsProps) => (
        <ProductVariants
          title={title}
          selectorStyle={selectorStyle}
          showStock={showStock}
          showLabels={showLabels}
          spacing={spacing}
          alignment={alignment}
          size={size}
          color={color}
          visibility={visibility}
        />
      ),
    },
    ProductPurchase: {
      fields: { ...blockStyleFields },
      render: ({
        ctaLabel,
        buyNowLabel,
        note,
        showQuantity,
        showAddToCart,
        showBuyNow,
        stickyMobile,
        spacing,
        alignment,
        size,
        color,
        visibility,
      }: ProductPurchaseProps) => (
        <ProductPurchase
          ctaLabel={ctaLabel}
          buyNowLabel={buyNowLabel}
          note={note}
          showQuantity={showQuantity}
          showAddToCart={showAddToCart}
          showBuyNow={showBuyNow}
          stickyMobile={stickyMobile}
          spacing={spacing}
          alignment={alignment}
          size={size}
          color={color}
          visibility={visibility}
        />
      ),
    },
    ProductDescription: {
      fields: { ...blockStyleFields },
      render: ({
        title,
        maxLines,
        collapsible,
        defaultExpanded,
        spacing,
        alignment,
        size,
        color,
        visibility,
      }: ProductDescriptionProps) => (
        <ProductDescription
          title={title}
          maxLines={maxLines}
          collapsible={collapsible}
          defaultExpanded={defaultExpanded}
          spacing={spacing}
          alignment={alignment}
          size={size}
          color={color}
          visibility={visibility}
        />
      ),
    },
    ProductSpecs: {
      fields: { ...blockStyleFields },
      render: ({
        title,
        mode,
        emptyText,
        highlightKeys,
        rows,
        spacing,
        alignment,
        size,
        color,
        visibility,
      }: ProductSpecsProps) => (
        <ProductSpecs
          title={title}
          mode={mode}
          emptyText={emptyText}
          highlightKeys={highlightKeys}
          rows={rows}
          spacing={spacing}
          alignment={alignment}
          size={size}
          color={color}
          visibility={visibility}
        />
      ),
    },
    ProductReviews: {
      fields: { ...blockStyleFields },
      render: ({
        title,
        limit,
        showSummary,
        showForm,
        spacing,
        alignment,
        size,
        color,
        visibility,
      }: ProductReviewsProps) => (
        <ProductReviews
          title={title}
          limit={limit}
          showSummary={showSummary}
          showForm={showForm}
          spacing={spacing}
          alignment={alignment}
          size={size}
          color={color}
          visibility={visibility}
        />
      ),
    },
    ProductRelated: {
      fields: { ...blockStyleFields },
      render: ({
        title,
        source,
        limit,
        columns,
        showPrice,
        spacing,
        alignment,
        size,
        color,
        visibility,
      }: ProductRelatedProps) => (
        <ProductRelated
          title={title}
          source={source}
          limit={limit}
          columns={columns}
          showPrice={showPrice}
          spacing={spacing}
          alignment={alignment}
          size={size}
          color={color}
          visibility={visibility}
        />
      ),
    },
    CollectionListing: {
      render: ({
        title,
        emptyMessage,
        limit,
        columns,
        sort,
        showFilters,
        showSort,
        showPagination,
      }: CollectionListingProps) => (
        <CollectionListing
          title={title}
          emptyMessage={emptyMessage}
          limit={limit}
          columns={columns}
          sort={sort}
          showFilters={showFilters}
          showSort={showSort}
          showPagination={showPagination}
        />
      ),
    },
  },
};