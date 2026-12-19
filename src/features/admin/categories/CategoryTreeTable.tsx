"use client";

import {
  ChevronDown,
  ChevronRight,
  Edit2,
  FolderTree,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import type { CategoryRow } from "./category-tree";
import type { Category } from "./types";

export default function CategoryTreeTable({
  search,
  onSearchChange,
  visibleRows,
  categoriesCount,
  categoryById,
  loading,
  isPending,
  submitting,
  onToggle,
  onEdit,
  onDelete,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  visibleRows: CategoryRow<Category>[];
  categoriesCount: number;
  categoryById: Map<number, Category>;
  loading: boolean;
  isPending: (id: number) => boolean;
  submitting: boolean;
  onToggle: (id: number) => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}) {
  return (
    <div className="admin-card overflow-hidden">
      <div className="p-4 border-b border-[var(--app-border)]">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--app-muted-foreground)]" />
          <input
            type="text"
            placeholder="Tìm kiếm danh mục..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
          />
        </div>
      </div>

      {loading && visibleRows.length === 0 ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 text-[var(--app-accent-foreground)] animate-spin" />
        </div>
      ) : visibleRows.length === 0 && categoriesCount > 0 ? (
        <div className="text-center py-16 px-4">
          <FolderTree className="h-12 w-12 text-[var(--app-muted-foreground)] mx-auto mb-3" />
          <p className="text-[var(--app-muted-foreground)] font-medium">
            Không tìm thấy danh mục phù hợp
          </p>
          <p className="text-xs text-[var(--app-muted-foreground)] mt-1">
            Thử từ khóa khác hoặc xóa ô tìm kiếm.
          </p>
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="text-center py-16 px-4">
          <FolderTree className="h-12 w-12 text-[var(--app-muted-foreground)] mx-auto mb-3" />
          <p className="text-[var(--app-muted-foreground)] font-medium">
            Chưa có danh mục nào
          </p>
          <p className="text-xs text-[var(--app-muted-foreground)] mt-1">
            Bắt đầu tạo danh mục đầu tiên cho cửa hàng của bạn.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-[var(--app-muted-foreground)]">
            <thead className="bg-[var(--app-muted)] text-xs uppercase text-[var(--app-muted-foreground)] font-semibold border-b border-[var(--app-border)]">
              <tr>
                <th className="px-6 py-3">Tên danh mục</th>
                <th className="px-6 py-3">Đường dẫn (Slug)</th>
                <th className="px-6 py-3">Danh mục cha</th>
                <th className="px-6 py-3 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {visibleRows.map(({ category: cat, depth, hasChildren, expanded }) => {
                const parent =
                  cat.parent ??
                  (cat.parent_id != null
                    ? categoryById.get(cat.parent_id)
                    : undefined);
                return (
                  <tr
                    key={cat.id}
                    aria-busy={isPending(cat.id)}
                    className="hover:bg-[var(--app-muted)] transition-colors"
                  >
                    <td className="px-6 py-4 font-semibold text-[var(--app-card-foreground)]">
                      <div
                        className="flex items-center gap-2"
                        style={{
                          paddingInlineStart: `${Math.min(depth, 6) * 1.25}rem`,
                        }}
                      >
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={() => onToggle(cat.id)}
                            disabled={search.trim().length > 0}
                            aria-expanded={expanded}
                            aria-label={`${expanded ? "Thu gọn" : "Mở"} danh mục ${cat.name}`}
                            className="relative inline-flex size-8 items-center justify-center rounded text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50 before:absolute before:-inset-1.5"
                          >
                            {expanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>
                        ) : (
                          <span className="w-8 shrink-0" aria-hidden="true" />
                        )}
                        <FolderTree className="h-4 w-4 text-[var(--app-accent-foreground)] shrink-0" />
                        {cat.name}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[var(--app-muted-foreground)] font-mono text-xs">
                      {cat.slug}
                    </td>
                    <td className="px-6 py-4">
                      {parent ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-muted)] text-[var(--app-card-foreground)]">
                          {parent.name}
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--app-muted-foreground)]">
                          Danh mục gốc
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => onEdit(cat)}
                        disabled={submitting || isPending(cat.id)}
                        className="p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-accent-foreground)] hover:bg-[var(--app-muted)] rounded-md transition-colors"
                        title="Chỉnh sửa"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onDelete(cat)}
                        disabled={submitting || isPending(cat.id)}
                        className="p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)] rounded-md transition-colors"
                        title="Xóa"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
