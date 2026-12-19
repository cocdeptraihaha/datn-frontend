import type { SitePageData } from "@/page-builder/types";

type SiteBlock = SitePageData["content"][number];

export function categoriesBeforeProducts(content: SiteBlock[]): SiteBlock[] {
  const productIndex = content.findIndex((block) => block.type === "ProductGrid");
  const categoryIndex = content.findIndex((block) => block.type === "CategoryGrid");

  if (productIndex === -1 || categoryIndex === -1 || categoryIndex < productIndex) {
    return content;
  }

  const categoryBlock = content[categoryIndex];
  const rest = content.filter((_, index) => index !== categoryIndex);
  const target = rest.findIndex((block) => block.type === "ProductGrid");

  return [...rest.slice(0, target), categoryBlock, ...rest.slice(target)];
}
