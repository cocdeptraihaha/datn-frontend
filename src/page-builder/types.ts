import type { Data } from "@puckeditor/core";

export type MediaAsset = {
  url: string;
  alt_text?: string | null;
  mime_type?: string | null;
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

export type BenefitItem = {
  icon?: string;
  title: string;
  description?: string;
};

export type BenefitsProps = {
  id?: string;
  title?: string;
  items: BenefitItem[];
};

export type SitePageProps = {
  HeroSection: HeroProps;
  RichTextSection: RichTextProps;
  ImageSection: ImageSectionProps;
  ProductGrid: ProductGridProps;
  CategoryGrid: CategoryGridProps;
  BenefitsSection: BenefitsProps;
};

export type SitePageRootProps = {
  title?: string;
};

export type SitePageData = Data<SitePageProps, SitePageRootProps>;

export type SitePageRecord = {
  slug: string;
  title: string;
  page_type: string;
  draft_data: SitePageData;
  draft_version: number;
  published_version: number | null;
  published_at: string | null;
  updated_at: string | null;
};

export type PublicSitePage = {
  slug: string;
  title: string;
  published_data: SitePageData;
};
