"use client";

import { Edit2, Loader2, Sliders, Trash2 } from "lucide-react";
import type { Attribute } from "./types";

const PREVIEW_LIMIT = 5;

export default function VariantAttributesTable({
  attributes,
  loading,
  isPending,
  submitting,
  canManage,
  onOpenEdit,
  onDelete,
  onOpenValues,
}: {
  attributes: Attribute[];
  loading: boolean;
  isPending: (id: number) => boolean;
  submitting: boolean;
  canManage: boolean;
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
        <table className="block w-full text-left text-sm text-[var(--app-muted-foreground)] md:table">
          <thead className="hidden md:table-header-group bg-[var(--app-muted)] text-xs uppercase text-[var(--app-muted-foreground)] font-semibold border-b border-[var(--app-border)]">
            <tr>
              <th className="px-6 py-3">Tên thuộc tính</th>
              <th className="px-6 py-3">Mã Code</th>
              <th className="px-6 py-3">Kiểu hiển thị</th>
              <th className="px-6 py-3">Các giá trị (Values)</th>
              <th className="px-6 py-3 text-right">Hành động</th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-[var(--app-border)] md:table-row-group">
            {attributes.map((attr) => {
              const values = attr.values ?? [];
              const previewValues = values.slice(0, PREVIEW_LIMIT);
              const hiddenCount = values.length - previewValues.length;
              const hasUsedValue = values.some(
                (value) => (value.products_count ?? 0) > 0,
              );
              const deleteReason = !canManage
                ? "Bạn không có quyền quản lý thuộc tính."
                : hasUsedValue
                  ? "Không thể xóa thuộc tính vì đang có giá trị được sử dụng cho sản phẩm."
                  : null;
              const rowBusy = submitting || isPending(attr.id);

              return (
                <tr
                  key={attr.id}
                  aria-busy={isPending(attr.id)}
                  className="block px-4 py-4 space-y-2 hover:bg-[var(--app-muted)] transition-colors md:table-row md:space-y-0 md:p-0"
                >
                  <td className="block font-semibold text-[var(--app-card-foreground)] md:table-cell md:px-6 md:py-4">
                    <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                      Tên
                    </span>
                    <span className="break-words [overflow-wrap:anywhere]">
                      {attr.name}
                    </span>
                  </td>
                  <td className="block md:table-cell md:px-6 md:py-4">
                    <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                      Mã
                    </span>
                    <span className="font-mono text-xs text-[var(--app-accent-foreground)] break-all">
                      {attr.code}
                    </span>
                  </td>
                  <td className="block md:table-cell md:px-6 md:py-4">
                    <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                      Kiểu
                    </span>
                    <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-[var(--app-muted)] text-[var(--app-card-foreground)] capitalize">
                      {attr.type}
                    </span>
                  </td>
                  <td className="block md:table-cell md:px-6 md:py-4">
                    <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                      Giá trị
                    </span>
                    <div className="flex flex-wrap gap-1.5 items-center min-w-0">
                      {previewValues.map((val) => {
                        const display = val.label?.trim() || val.value;
                        const title = val.label?.trim()
                          ? `${val.label} — ${val.value}`
                          : val.value;
                        return (
                          <span
                            key={val.id}
                            title={title}
                            className="inline-flex max-w-full items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-[var(--app-accent)] text-[var(--app-accent-foreground)] border border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)]"
                          >
                            {val.color_code && (
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--app-input)]"
                                style={{ backgroundColor: val.color_code }}
                              />
                            )}
                            <span className="max-w-[11rem] truncate">
                              {display}
                            </span>
                          </span>
                        );
                      })}
                      {hiddenCount > 0 && (
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[var(--app-muted)] text-[var(--app-card-foreground)] border border-[var(--app-border)]"
                          title={`Còn ${hiddenCount} giá trị khác`}
                        >
                          +{hiddenCount}
                        </span>
                      )}
                      <span className="text-xs text-[var(--app-muted-foreground)] whitespace-nowrap">
                        Tổng {values.length} giá trị
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenValues(attr)}
                        disabled={rowBusy}
                        aria-label={`Quản lý giá trị của ${attr.name}`}
                        title="Quản lý giá trị"
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-[var(--app-card-foreground)] hover:text-[var(--app-accent-foreground)] hover:bg-[var(--app-muted)] rounded border border-dashed border-[var(--app-input)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Sliders className="h-3 w-3" />
                        Quản lý giá trị
                      </button>
                    </div>
                  </td>
                  <td className="block md:table-cell md:px-6 md:py-4 md:text-right">
                    <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                      Thao tác
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                      <button
                        type="button"
                        onClick={() => onOpenEdit(attr)}
                        disabled={!canManage || rowBusy}
                        aria-label={`Chỉnh sửa thuộc tính ${attr.name}`}
                        title={
                          canManage
                            ? "Chỉnh sửa"
                            : "Bạn không có quyền quản lý thuộc tính."
                        }
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--app-muted-foreground)] hover:text-[var(--app-accent-foreground)] hover:bg-[var(--app-muted)] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Edit2 className="h-4 w-4" />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(attr.id)}
                        disabled={Boolean(deleteReason) || rowBusy}
                        aria-label={
                          deleteReason
                            ? `Không thể xóa thuộc tính ${attr.name}: ${deleteReason}`
                            : `Xóa thuộc tính ${attr.name}`
                        }
                        title={deleteReason ?? "Xóa"}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
