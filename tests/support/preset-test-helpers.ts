export const ALLOWED_BLOCK_TYPES = new Set([
  "HeroSection",
  "RichTextSection",
  "ImageSection",
  "ProductGrid",
  "CategoryGrid",
  "BenefitsSection",
  "ProductSearch",
  "FaqSection",
  "ImageGallery",
  "PromoBanner",
  "IconCard",
  "CampaignBanner",
  "GridSection",
  "StorySection",
  "TeamSection",
  "ContactSection",
  "PolicySection",
  "TimelineSection",
  "StatsSection",
  "TestimonialsSection",
  "FaqCategories",
  "ProductGallery",
  "ProductHeading",
  "ProductPrice",
  "ProductVariants",
  "ProductPurchase",
  "ProductDescription",
  "ProductSpecs",
  "ProductReviews",
  "ProductRelated",
  "CollectionListing",
]);

export const PRODUCT_BLOCK_TYPES = [
  "ProductGallery",
  "ProductHeading",
  "ProductPrice",
  "ProductVariants",
  "ProductPurchase",
  "ProductDescription",
  "ProductSpecs",
  "ProductReviews",
  "ProductRelated",
];

export const GRID_PRESETS = ["one", "halves", "third-left", "third-right", "thirds", "quarters"];
export const GRID_SLOTS = ["column1", "column2", "column3", "column4"];

export type RawBlock = { type: string; props: Record<string, unknown> };

export type RawData = {
  content: RawBlock[];
  root?: { props?: Record<string, unknown> };
  zones?: Record<string, RawBlock[]>;
};

export const flattenBlocks = (data: RawData): RawBlock[] => {
  const blocks: RawBlock[] = [];
  const walk = (list: RawBlock[]) => {
    for (const block of list) {
      blocks.push(block);
      if (block.type === "GridSection") {
        for (const slot of GRID_SLOTS) {
          const value = block.props?.[slot];
          if (Array.isArray(value)) {
            walk(value as RawBlock[]);
          }
        }
      }
    }
  };
  walk(data.content);
  if (data.zones) {
    for (const list of Object.values(data.zones)) {
      walk(list);
    }
  }
  return blocks;
};

export const depthOf = (value: unknown): number => {
  if (!value || typeof value !== "object") {
    return 1;
  }

  const items = Array.isArray(value) ? value : Object.values(value);
  return 1 + Math.max(0, ...items.map(depthOf));
};
