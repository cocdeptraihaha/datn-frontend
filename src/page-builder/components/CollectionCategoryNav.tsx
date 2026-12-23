"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import {
  buildCategoryRows,
  getCategoryExpansionIds,
  nestCategoryRows,
  type CategoryTreeNode,
  type CategoryTreeSource,
} from "@/lib/category-tree";

type CollectionCategoryNavProps = {
  categories: readonly CategoryTreeSource[];
  activeSlug: string;
  isAdminPreview: boolean;
  onSelect: (slug: string) => void;
  hrefForSlug: (slug: string) => string;
};

const itemClass =
  "flex min-h-11 min-w-0 flex-1 items-center rounded-lg px-3 py-2 text-left text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface";
const itemLabelClass =
  "min-w-0 whitespace-normal break-words text-balance leading-snug";
const activeItemClass = "bg-tenant-primary font-semibold text-tenant-primary-foreground";
const idleItemClass =
  "text-tenant-foreground/70 hover:bg-tenant-background hover:text-tenant-foreground";
const chevronClass =
  "relative inline-flex size-8 shrink-0 items-center justify-center rounded-md text-tenant-foreground/70 transition-colors hover:bg-tenant-background hover:text-tenant-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface before:absolute before:-inset-1.5";

type CategoryNavListProps = {
  nodes: readonly CategoryTreeNode<CategoryTreeSource>[];
  depth: number;
  activeSlug: string;
  isAdminPreview: boolean;
  onSelect: (slug: string) => void;
  hrefForSlug: (slug: string) => string;
  onToggle: (id: number) => void;
  topItem?: ReactNode;
};

function CategoryNavList({
  nodes,
  depth,
  activeSlug,
  isAdminPreview,
  onSelect,
  hrefForSlug,
  onToggle,
  topItem,
}: CategoryNavListProps) {
  return (
    <ul
      className={
        depth === 0
          ? "space-y-1"
          : "ml-4 space-y-1 border-l border-tenant-foreground/10 pl-8"
      }
    >
      {topItem}
      {nodes.map((node) => {
        const { category, hasChildren, expanded } = node.row;
        const isActive = activeSlug === category.slug;
        return (
          <li key={category.id}>
            <div className="flex items-center gap-0.5">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onToggle(category.id);
                  }}
                  aria-expanded={expanded}
                  aria-label={`${expanded ? "Thu gọn" : "Mở rộng"} danh mục ${category.name}`}
                  className={chevronClass}
                >
                  {expanded ? (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              ) : null}
              {isAdminPreview ? (
                <button
                  type="button"
                  onClick={() => onSelect(category.slug)}
                  aria-current={isActive ? "true" : undefined}
                  className={`${itemClass} ${isActive ? activeItemClass : idleItemClass}`}
                >
                  <span className={itemLabelClass}>{category.name}</span>
                </button>
              ) : (
                <Link
                  href={hrefForSlug(category.slug)}
                  aria-current={isActive ? "page" : undefined}
                  className={`${itemClass} ${isActive ? activeItemClass : idleItemClass}`}
                >
                  <span className={itemLabelClass}>{category.name}</span>
                </Link>
              )}
            </div>
            {node.children.length > 0 ? (
              <CategoryNavList
                nodes={node.children}
                depth={depth + 1}
                activeSlug={activeSlug}
                isAdminPreview={isAdminPreview}
                onSelect={onSelect}
                hrefForSlug={hrefForSlug}
                onToggle={onToggle}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export default function CollectionCategoryNav({
  categories,
  activeSlug,
  isAdminPreview,
  onSelect,
  hrefForSlug,
}: CollectionCategoryNavProps) {
  const activeCategory = categories.find((category) => category.slug === activeSlug);
  const autoExpandedIds = getCategoryExpansionIds(categories, activeCategory?.id);
  const contextKey = `${activeSlug}|${Array.from(autoExpandedIds)
    .sort((a, b) => a - b)
    .join(",")}`;
  const [expansionState, setExpansionState] = useState<{
    contextKey: string;
    expandedIds: Set<number>;
  }>(() => ({
    contextKey,
    expandedIds: new Set(autoExpandedIds),
  }));

  if (expansionState.contextKey !== contextKey) {
    setExpansionState({
      contextKey,
      expandedIds: new Set(autoExpandedIds),
    });
  }

  const expandedIds =
    expansionState.contextKey === contextKey ? expansionState.expandedIds : autoExpandedIds;

  const toggleExpanded = (id: number) => {
    setExpansionState((prev) => {
      const base = prev.contextKey === contextKey ? prev.expandedIds : autoExpandedIds;
      const next = new Set(base);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { contextKey, expandedIds: next };
    });
  };

  const rows = buildCategoryRows(categories, expandedIds, "");
  const tree = nestCategoryRows(rows);

  const isAllActive = activeSlug === "all";
  const allItem = (
    <li>
      <div className="flex items-center gap-0.5">
        {isAdminPreview ? (
          <button
            type="button"
            onClick={() => onSelect("all")}
            aria-current={isAllActive ? "true" : undefined}
            className={`${itemClass} ${isAllActive ? activeItemClass : idleItemClass}`}
          >
            Tất cả sản phẩm
          </button>
        ) : (
          <Link
            href={hrefForSlug("all")}
            aria-current={isAllActive ? "page" : undefined}
            className={`${itemClass} ${isAllActive ? activeItemClass : idleItemClass}`}
          >
            Tất cả sản phẩm
          </Link>
        )}
      </div>
    </li>
  );

  return (
    <div>
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider sf-muted">
        Danh mục
      </h2>
      <nav aria-label="Danh mục sản phẩm">
        <CategoryNavList
          nodes={tree}
          depth={0}
          activeSlug={activeSlug}
          isAdminPreview={isAdminPreview}
          onSelect={onSelect}
          hrefForSlug={hrefForSlug}
          onToggle={toggleExpanded}
          topItem={allItem}
        />
      </nav>
    </div>
  );
}
