"use client";

interface StoreHeaderCategoryNavProps {
  categories: Array<{ id: number; name: string; slug: string }>;
  selectedCategory: string;
  onSelectCategory?: (slug: string) => void;
}

export default function StoreHeaderCategoryNav({
  categories,
  selectedCategory,
  onSelectCategory,
}: StoreHeaderCategoryNavProps) {
  if (categories.length === 0) {
    return null;
  }

  const allSelected = !selectedCategory || selectedCategory === "all";

  return (
    <nav
      aria-label="Danh mục sản phẩm"
      className="sf-category-scroll flex min-w-0 max-w-full items-center gap-2 overflow-x-auto overscroll-x-contain whitespace-nowrap px-0.5 pt-0.5 pb-1.5"
    >
      <button
        type="button"
        aria-current={allSelected ? "page" : undefined}
        onClick={() => onSelectCategory?.("")}
        className={`shrink-0 max-sm:min-h-11 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
          allSelected
            ? "bg-tenant-primary text-tenant-primary-foreground shadow-sm shadow-tenant-primary/25"
            : "bg-tenant-background text-tenant-foreground/70 hover:bg-tenant-primary hover:text-tenant-primary-foreground"
        }`}
      >
        Tất cả
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          aria-current={selectedCategory === cat.slug ? "page" : undefined}
          onClick={() => onSelectCategory?.(cat.slug)}
          className={`shrink-0 max-sm:min-h-11 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
            selectedCategory === cat.slug
              ? "bg-tenant-primary text-tenant-primary-foreground shadow-sm shadow-tenant-primary/25"
              : "bg-tenant-background text-tenant-foreground/70 hover:bg-tenant-primary hover:text-tenant-primary-foreground"
          }`}
        >
          {cat.name}
        </button>
      ))}
    </nav>
  );
}
