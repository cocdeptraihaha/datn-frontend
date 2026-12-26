import type { ComponentData, Data } from "@puckeditor/core";

export type MediaAsset = {
  url: string;
  alt_text?: string | null;
  mime_type?: string | null;
  width?: number | null;
  height?: number | null;
};

export type MediaValue = {
  mediaId: number;
  alt?: string;
  media?: MediaAsset;
};

export type TextHeadingLevel = "h1" | "h2" | "h3" | "h4";
export type TextSize = "auto" | "sm" | "md" | "lg" | "xl";
export type TextWeight = "auto" | "normal" | "medium" | "semibold" | "bold" | "extrabold";
export type TextAlignment = "left" | "center" | "right";

/** Bounded typography presets; missing props preserve existing published layouts. */
export type HeadingTypographyProps = {
  headingLevel?: TextHeadingLevel | "auto";
  headingSize?: TextSize;
  headingWeight?: TextWeight;
};

export type TextTypographyProps = HeadingTypographyProps & {
  bodySize?: TextSize;
  bodyWeight?: TextWeight;
  textAlignment?: TextAlignment;
};

export type HeroProps = TextTypographyProps & {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  buttonLabel?: string;
  buttonHref?: string;
  image?: MediaValue | null;
};

export type RichTextProps = TextTypographyProps & {
  id?: string;
  title?: string;
  content: string;
};

export type ImageSectionProps = {
  id?: string;
  image?: MediaValue | null;
  caption?: string;
};

export type ProductGridProps = {
  id?: string;
  title?: string;
  source?: "latest" | "featured" | "category";
  categorySlug?: string;
  limit?: number;
};

export type CategoryGridProps = {
  id?: string;
  title?: string;
  limit?: number;
};

export type IconPreset =
  | "truck"
  | "shield"
  | "refresh"
  | "headphones"
  | "sparkles"
  | "star"
  | "heart"
  | "package"
  | "credit-card"
  | "leaf";

export type BenefitItem = {
  icon?: IconPreset | string;
  iconImage?: MediaValue | null;
  title: string;
  description?: string;
};

export type BenefitsProps = {
  id?: string;
  title?: string;
  items: BenefitItem[];
};

export type ProductSearchProps = {
  id?: string;
  title?: string;
  placeholder?: string;
  limit?: number;
};

export type FaqItem = {
  question: string;
  answer: string;
};

export type FaqSectionProps = {
  id?: string;
  title?: string;
  openFirst?: boolean;
  items: FaqItem[];
};

export type ImageGalleryProps = {
  id?: string;
  title?: string;
  images: MediaValue[];
  layout?: "grid" | "featured";
  ratio?: "square" | "portrait" | "landscape";
};

export type PromoBannerProps = TextTypographyProps & {
  id?: string;
  title: string;
  description?: string;
  buttonLabel?: string;
  buttonHref?: string;
  image?: MediaValue | null;
  align?: "left" | "center" | "right";
};

export type IconCardProps = {
  id?: string;
  icon?: IconPreset | string;
  iconImage?: MediaValue | null;
  title: string;
  description?: string;
  href?: string;
};

export type CampaignBannerPreset = "discount" | "new" | "bestseller" | "trust" | "seasonal";

export type CampaignBannerLayout = "inline" | "hero";

export type CampaignBannerAlign = "left" | "center" | "right";

export type CampaignBannerRatio = "auto" | "square" | "portrait" | "landscape";

export type CampaignSlide = {
  id?: string;
  preset?: CampaignBannerPreset | string;
  eyebrow?: string;
  title?: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
  desktopImage?: MediaValue | null;
  mobileImage?: MediaValue | null;
};

export type CampaignBannerProps = {
  id?: string;
  layout?: CampaignBannerLayout | string;
  align?: CampaignBannerAlign;
  ratio?: CampaignBannerRatio;
  slides?: CampaignSlide[];
};

export type SplitHeroSectionProps = TextTypographyProps & {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  buttonLabel?: string;
  buttonHref?: string;
  image?: MediaValue | null;
  imagePosition?: "left" | "right";
  imageRatio?: "portrait" | "square" | "landscape";
  objectPosition?: string;
};

export type CategoryShowcaseItem = {
  title: string;
  href: string;
  image?: MediaValue | null;
};

export type CategoryShowcaseProps = {
  id?: string;
  eyebrow?: string;
  title?: string;
  items: CategoryShowcaseItem[];
};

export type StorefrontBannerPlacement =
  | "above-header"
  | "below-header"
  | "category"
  | "footer"
  | "sticky"
  | "popup";

export type StorefrontBanner = {
  id: string;
  placement: StorefrontBannerPlacement;
  categorySlug?: string;
  delay?: number;
  content: CampaignSlide;
};

export type GridPreset = "one" | "halves" | "third-left" | "third-right" | "thirds" | "quarters";

export type GridSlotName = "column1" | "column2" | "column3" | "column4";

export type GridStickyColumn = "column2";

export type GridColumnSpan = {
  mobile?: number;
  tablet?: number;
  desktop?: number;
};

export type BlockSpacing = "none" | "sm" | "md" | "lg";

export type BlockAlignment = "left" | "center" | "right";

export type BlockSize = "sm" | "md" | "lg";

export type BlockColor =
  | "default"
  | "primary"
  | "accent"
  | "background"
  | "surface"
  | "foreground";

export type BlockVisibility = {
  mobile?: boolean;
  tablet?: boolean;
  desktop?: boolean;
};

export type BlockStyleProps = {
  spacing?: BlockSpacing;
  alignment?: BlockAlignment;
  size?: BlockSize;
  color?: BlockColor;
  visibility?: BlockVisibility;
};

export type GridSlot = ComponentData[];

export type GridSectionProps = {
  id?: string;
  preset?: GridPreset;
  gap?: "none" | "sm" | "md" | "lg";
  padding?: "none" | "sm" | "md" | "lg";
  align?: "start" | "center" | "end" | "stretch";
  maxWidth?: "full" | "wide" | "normal" | "narrow";
  activeColumns?: number;
  spans?: Partial<Record<GridSlotName, GridColumnSpan>>;
  stickyColumn?: GridStickyColumn;
  column1?: GridSlot;
  column2?: GridSlot;
  column3?: GridSlot;
  column4?: GridSlot;
};

export type StorefrontThemeValue = Partial<
  Record<"primary" | "accent" | "background" | "surface" | "foreground", string>
>;

export type ProductGalleryProps = BlockStyleProps & {
  id?: string;
  title?: string;
  layout?: "grid" | "carousel" | "stacked";
  aspectRatio?: "square" | "portrait" | "landscape" | "auto";
  showThumbnails?: boolean;
  showZoom?: boolean;
};

export type ProductHeadingProps = BlockStyleProps & HeadingTypographyProps & {
  id?: string;
  eyebrow?: string;
  alignment?: "left" | "center" | "right";
  headingLevel?: TextHeadingLevel | "auto";
  showBrand?: boolean;
  showRating?: boolean;
  showSku?: boolean;
};

export type ProductPriceProps = BlockStyleProps & {
  id?: string;
  alignment?: "left" | "center" | "right";
  showCompareAt?: boolean;
  showDiscountBadge?: boolean;
  showTaxNote?: boolean;
};

export type ProductVariantsProps = BlockStyleProps & {
  id?: string;
  title?: string;
  selectorStyle?: "buttons" | "dropdown";
  showStock?: boolean;
  showLabels?: boolean;
};

export type ProductPurchaseProps = BlockStyleProps & {
  id?: string;
  ctaLabel?: string;
  buyNowLabel?: string;
  note?: string;
  showQuantity?: boolean;
  showAddToCart?: boolean;
  showBuyNow?: boolean;
  stickyMobile?: boolean;
};

export type ProductDescriptionProps = BlockStyleProps & {
  id?: string;
  title?: string;
  maxLines?: number;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  emptyText?: string;
};

export type ProductSpecsMode = "grouped" | "tabs" | "accordion" | "highlights";

export type ProductSpecRowSetting = {
  key: string;
  label?: string;
  hidden?: boolean;
  group?: string;
};

export type ProductSpecsProps = BlockStyleProps & {
  id?: string;
  title?: string;
  mode?: ProductSpecsMode;
  emptyText?: string;
  highlightKeys?: string[];
  rows?: ProductSpecRowSetting[];
};

export type ProductReviewsProps = BlockStyleProps & {
  id?: string;
  title?: string;
  limit?: number;
  showSummary?: boolean;
  showForm?: boolean;
};

export type ProductRelatedProps = BlockStyleProps & {
  id?: string;
  title?: string;
  limit?: number;
  columns?: number;
  source?: "semantic" | "related" | "same_category" | "category" | "latest";
  showPrice?: boolean;
};

export type CollectionListingProps = {
  id?: string;
  title?: string;
  emptyMessage?: string;
  limit?: number;
  columns?: number;
  sort?: "latest" | "price_asc" | "price_desc" | "name";
  showFilters?: boolean;
  showSort?: boolean;
  showPagination?: boolean;
};

export type SitePagePageType = "home" | "content" | "policy" | "product" | "collection";

export type SitePageVersion = {
  version: number;
  published_at: string | null;
};

export type ExtraContentBlockKeys =
  | "StorySection"
  | "TeamSection"
  | "ContactSection"
  | "PolicySection"
  | "TimelineSection"
  | "StatsSection"
  | "TestimonialsSection"
  | "FaqCategories";

export type ExtraContentBlockProps = {
  [K in ExtraContentBlockKeys]: Record<string, unknown> & { id?: string };
};

export type SitePageProps = {
  HeroSection: HeroProps;
  RichTextSection: RichTextProps;
  ImageSection: ImageSectionProps;
  ProductGrid: ProductGridProps;
  CategoryGrid: CategoryGridProps;
  BenefitsSection: BenefitsProps;
  ProductSearch: ProductSearchProps;
  FaqSection: FaqSectionProps;
  ImageGallery: ImageGalleryProps;
  PromoBanner: PromoBannerProps;
  IconCard: IconCardProps;
  CampaignBanner: CampaignBannerProps;
  SplitHeroSection: SplitHeroSectionProps;
  CategoryShowcase: CategoryShowcaseProps;
  GridSection: GridSectionProps;
  ProductGallery: ProductGalleryProps;
  ProductHeading: ProductHeadingProps;
  ProductPrice: ProductPriceProps;
  ProductVariants: ProductVariantsProps;
  ProductPurchase: ProductPurchaseProps;
  ProductDescription: ProductDescriptionProps;
  ProductSpecs: ProductSpecsProps;
  ProductReviews: ProductReviewsProps;
  ProductRelated: ProductRelatedProps;
  CollectionListing: CollectionListingProps;
} & ExtraContentBlockProps;

export type SitePageRootProps = {
  title?: string;
  theme?: StorefrontThemeValue;
  storefrontBanners?: StorefrontBanner[];
};

export type SitePageData = Data<SitePageProps, SitePageRootProps>;

export type SitePageChangeKind = "added" | "modified" | "removed" | "moved";

export type SitePageChange = {
  kind: SitePageChangeKind;
  block_id: string | null;
  block_type: string | null;
  path: string[];
  fields: string[];
};

export type SitePageRecord = {
  slug: string;
  title: string;
  page_type: string;
  draft_data: SitePageData;
  draft_version: number;
  published_version: number | null;
  published_at: string | null;
  updated_at: string | null;
  has_unpublished_changes?: boolean;
  unpublished_changes?: SitePageChange[];
};

export type PublicSitePage = {
  slug: string;
  title: string;
  published_data: SitePageData;
};