import type { ListParams } from "@/lib/query-keys";

export interface Category {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  parent?: Category;
  children?: Category[];
  media_id?: number | null;
  media?: { id: number; url: string } | null;
}

export const matchesCategory = (category: Category, { search }: ListParams) =>
  typeof search !== "string" ||
  category.name.toLowerCase().includes(search.toLowerCase());
