"use client";

import Link from "next/link";

interface CollectionCategory {
  id: number;
  name: string;
  slug: string;
}

interface CollectionSidebarProps {
  categories: CollectionCategory[];
  slug: string;
  categoryLink: (categorySlug: string) => string;
}

export default function CollectionSidebar({
  categories,
  slug,
  categoryLink,
}: CollectionSidebarProps) {
  return (
    <aside className="w-full shrink-0 lg:w-56">
      <div className="rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-4 shadow-sm shadow-tenant-foreground/[0.02]">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider sf-muted">
          Danh mục
        </h2>
        <ul className="space-y-1">
          <li>
            <Link
              href={categoryLink("all")}
              className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                slug === "all"
                  ? "bg-tenant-primary font-semibold text-tenant-primary-foreground"
                  : "text-tenant-foreground/70 hover:bg-tenant-background hover:text-tenant-foreground"
              }`}
            >
              Tất cả sản phẩm
            </Link>
          </li>
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={categoryLink(category.slug)}
                className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                  slug === category.slug
                    ? "bg-tenant-primary font-semibold text-tenant-primary-foreground"
                    : "text-tenant-foreground/70 hover:bg-tenant-background hover:text-tenant-foreground"
                }`}
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
