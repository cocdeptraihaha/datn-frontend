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

export type HeroProps = {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  buttonLabel?: string;
  buttonHref?: string;
  image?: MediaValue | null;
};

export type RichTextProps = {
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
  /** Optional uploaded/library image that overrides the built-in icon. */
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

export type PromoBannerProps = {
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

export type GridColumnSpan = {
  mobile?: number;
  tablet?: number;
  desktop?: number;
};

/**
 * Slot props are stored as arrays of child blocks. Puck converts them into
 * render callbacks for the editor and the server renderer.
 */
export type GridSlot = ComponentData[];

export type GridSectionProps = {
  id?: string;
  preset?: GridPreset;
  gap?: "none" | "sm" | "md" | "lg";
  padding?: "none" | "sm" | "md" | "lg";
  align?: "start" | "center" | "end" | "stretch";
  maxWidth?: "full" | "wide" | "normal" | "narrow";
  /** Computed by resolveData: preset columns plus any inactive slot that still has content. */
  activeColumns?: number;
  spans?: Partial<Record<GridSlotName, GridColumnSpan>>;
  column1?: GridSlot;
  column2?: GridSlot;
  column3?: GridSlot;
  column4?: GridSlot;
};

/** Partial storefront palette stored at `root.props.theme` on the home page. */
export type StorefrontThemeValue = Partial<
  Record<"primary" | "accent" | "background" | "surface" | "foreground", string>
>;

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
  GridSection: GridSectionProps;
};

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