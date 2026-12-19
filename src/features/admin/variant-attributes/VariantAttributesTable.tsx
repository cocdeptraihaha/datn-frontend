"use client";

import { Edit2, Loader2, Plus, Sliders, Trash2 } from "lucide-react";
import type { Attribute } from "./types";

export default function VariantAttributesTable({
  attributes,
  loading,
  isPending,
  submitting,
  onOpenEdit,
  onDelete,
  onOpenValues,
}: {
  attributes: Attribute[];
  loading: boolean;
  isPending: (id: number) => boolean;
  submitting: boolean;
  onOpenEdit: (attr: Attribute) => void;
  onDelete: (id: number) => void;
  onOpenValues: (attr: Attribute) => void;
}) {
  return (
    <div className="admin-card overflow-hidden">
      {loading && attributes.length === 0 ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 text-[var(--app-accent-foreground)] animate-spin" />
        </div>
      ) : attributes.length === 0 ? (
        <div className="text-center py-16 px-4">
          <Sliders className="h-12 w-12 text-[var(--app-muted-foreground)] mx-auto mb-3" />
          <p className="text-[var(--app-muted-foreground)] font-medium">
            Chưa có thuộc tính nào
          </p>
          <p className="text-xs text-[var(--app-muted-foreground)] mt-1">
            Thêm thuộc tính để tạo biến thể SKU cho sản phẩm.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-[var(--app-muted-foreground)]">
            <thead className="bg-[var(--app-muted)] text-xs uppercase text-[var(--app-muted-foreground)] font-semibold border-b border-[var(--app-border)]">
              <tr>
                <th className="px-6 py-3">Tên thuộc tính</th>
                <th className="px-6 py-3">Mã Code</th>
                <th className="px-6 py-3">Kiểu hiển thị</th>
                <th className="px-6 py-3">Các giá trị (Values)</th>
                <th className="px-6 py-3 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {attributes.map((attr) => (
                <tr
                  key={attr.id}
                  aria-busy={isPending(attr.id)}
                  className="hover:bg-[var(--app-muted)] transition-colors"
                >
                  <td className="px-6 py-4 font-semibold text-[var(--app-card-foreground)]">
                    {attr.name}
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-[var(--app-accent-foreground)]">
                    {attr.code}
                  </td>
                  <td className="px-6 py-4 capitalize">
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-[var(--app-muted)] text-[var(--app-card-foreground)]">
                      {attr.type}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1.5 items-center">
                      {attr.values?.map((val) => (
                        <span
                          key={val.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-[var(--app-accent)] text-[var(--app-accent-foreground)] border border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)]"
                        >
                          {val.color_code && (
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-[var(--app-input)]"
                              style={{ backgroundColor: val.color_code }}
                            />
                          )}
                          {val.value}
                        </span>
                      ))}
                      <button
                        onClick={() => onOpenValues(attr)}
                        disabled={submitting || isPending(attr.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-xs text-[var(--app-muted-foreground)] hover:text-[var(--app-accent-foreground)] hover:bg-[var(--app-muted)] rounded border border-dashed border-[var(--app-input)]"
                      >
                        <Plus className="h-3 w-3" />
                        Thêm giá trị
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <button
                      onClick={() => onOpenEdit(attr)}
                      disabled={submitting || isPending(attr.id)}
                      className="p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-accent-foreground)] hover:bg-[var(--app-muted)] rounded-md transition-colors"
                      title="Chỉnh sửa"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => onDelete(attr.id)}
                      disabled={submitting || isPending(attr.id)}
                      className="p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)] rounded-md transition-colors"
                      title="Xóa"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
