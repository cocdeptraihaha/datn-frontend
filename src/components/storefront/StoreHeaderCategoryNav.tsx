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

  return (
    <nav
      aria-label="Danh mục sản phẩm"
      className="no-scrollbar hidden items-center gap-2 overflow-x-auto pb-2.5 sm:flex"
    >
      <button
        type="button"
        onClick={() => onSelectCategory?.("")}
        className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
          selectedCategory === ""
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
          onClick={() => onSelectCategory?.(cat.slug)}
          className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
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
