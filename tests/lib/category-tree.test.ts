import { describe, expect, it } from "vitest";
import {
  buildCategoryRows,
  getCategoryExpansionIds,
  nestCategoryRows,
  type CategoryTreeSource,
} from "@/lib/category-tree";

const demoCategories: CategoryTreeSource[] = [
  { id: 1, name: "Áo thường ngày", slug: "ao-thuong-ngay", parent_id: null },
  { id: 2, name: "Áo thun ngắn tay", slug: "ao-thun-ngan-tay", parent_id: 1 },
  { id: 3, name: "Áo thun dài tay", slug: "ao-thun-dai-tay", parent_id: 1 },
  { id: 4, name: "Quần", slug: "quan", parent_id: null },
  { id: 5, name: "Jeans", slug: "jeans", parent_id: 4 },
  { id: 6, name: "Shorts", slug: "shorts", parent_id: 4 },
];

describe("buildCategoryRows", () => {
  it("shows only parent categories by default", () => {
    const rows = buildCategoryRows(demoCategories, new Set(), "");

    expect(rows.map((row) => row.category.id)).toEqual([1, 4]);
    expect(
      rows.every((row) => row.depth === 0 && row.hasChildren && !row.expanded),
    ).toBe(true);
  });

  it("reveals children with depth when a parent is expanded", () => {
    const rows = buildCategoryRows(demoCategories, new Set([4]), "");

    expect(rows.map((row) => [row.category.id, row.depth])).toEqual([
      [1, 0],
      [4, 0],
      [5, 1],
      [6, 1],
    ]);
    expect(rows[1].expanded).toBe(true);
  });

  it("handles missing parent_id, self-links, orphans and cycles without hanging", () => {
    const messyCategories: CategoryTreeSource[] = [
      { id: 10, name: "Missing parent_id", slug: "missing" },
      { id: 11, name: "Orphan", slug: "orphan", parent_id: 99 },
      { id: 12, name: "Self", slug: "self", parent_id: 12 },
      { id: 20, name: "Cycle A", slug: "cycle-a", parent_id: 21 },
      { id: 21, name: "Cycle B", slug: "cycle-b", parent_id: 20 },
      { id: 22, name: "Cycle child", slug: "cycle-child", parent_id: 21 },
    ];

    const rows = buildCategoryRows(messyCategories, new Set([20, 21]), "");

    expect(rows.map((row) => [row.category.id, row.depth])).toEqual([
      [10, 0],
      [11, 0],
      [12, 0],
      [20, 0],
      [21, 1],
      [22, 2],
    ]);
    expect(new Set(rows.map((row) => row.category.id)).size).toBe(6);
  });

  it("keeps ancestors visible while searching", () => {
    const rows = buildCategoryRows(demoCategories, new Set(), "jeans");

    expect(rows.map((row) => [row.category.id, row.depth])).toEqual([
      [4, 0],
      [5, 1],
    ]);
  });
});

describe("getCategoryExpansionIds", () => {
  it("returns the category and all of its ancestors", () => {
    const deepCategories: CategoryTreeSource[] = [
      ...demoCategories,
      { id: 7, name: "Slim", slug: "slim", parent_id: 5 },
    ];

    expect(
      Array.from(getCategoryExpansionIds(deepCategories, 7)).sort((a, b) => a - b),
    ).toEqual([4, 5, 7]);
  });

  it("stops at cycles, self-links, unknown parents and missing ids", () => {
    const cyclicCategories: CategoryTreeSource[] = [
      { id: 20, name: "Cycle A", slug: "cycle-a", parent_id: 21 },
      { id: 21, name: "Cycle B", slug: "cycle-b", parent_id: 20 },
      { id: 30, name: "Self", slug: "self", parent_id: 30 },
      { id: 40, name: "Orphan", slug: "orphan", parent_id: 99 },
    ];

    expect(
      Array.from(getCategoryExpansionIds(cyclicCategories, 20)).sort((a, b) => a - b),
    ).toEqual([20, 21]);
    expect(Array.from(getCategoryExpansionIds(cyclicCategories, 30))).toEqual([30]);
    expect(Array.from(getCategoryExpansionIds(cyclicCategories, 40))).toEqual([40]);
    expect(getCategoryExpansionIds(cyclicCategories, undefined).size).toBe(0);
    expect(getCategoryExpansionIds(cyclicCategories, 999).size).toBe(0);
  });
});

describe("nestCategoryRows", () => {
  it("nests visible rows into an accessible parent/child tree", () => {
    const rows = buildCategoryRows(demoCategories, new Set([4]), "");
    const tree = nestCategoryRows(rows);

    expect(tree.map((node) => node.row.category.id)).toEqual([1, 4]);
    expect(tree[0].children).toEqual([]);
    expect(
      tree[1].children.map((node) => [node.row.category.id, node.row.depth]),
    ).toEqual([
      [5, 1],
      [6, 1],
    ]);
  });
});
