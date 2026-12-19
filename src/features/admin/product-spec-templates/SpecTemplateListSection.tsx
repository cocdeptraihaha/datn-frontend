"use client";

import { TablePagination } from "@/components/admin/TablePagination";
import type { ProductSpecTemplate } from "@/components/admin/useProductSpecTemplates";
import {
  dangerButton,
  inputClass,
  secondaryButton,
} from "./spec-template-draft";

export default function SpecTemplateListSection({
  search,
  onSearchChange,
  templatesCount,
  filteredCount,
  templates,
  paged,
  currentPage,
  lastPage,
  perPage,
  canCreate,
  canEdit,
  canDelete,
  busy,
  onEdit,
  onDelete,
  onPageChange,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  templatesCount: number;
  filteredCount: number;
  templates: ProductSpecTemplate[];
  paged: ProductSpecTemplate[];
  currentPage: number;
  lastPage: number;
  perPage: number;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  busy: boolean;
  onEdit: (template: ProductSpecTemplate, opener: HTMLElement) => void;
  onDelete: (template: ProductSpecTemplate, opener: HTMLElement) => void;
  onPageChange: (page: number) => void;
}) {
  return (
    <section className="admin-card rounded-xl border border-border bg-card p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full space-y-1.5 sm:max-w-xs">
          <label htmlFor="spec-template-search" className="text-sm font-medium">
            Tìm mẫu
          </label>
          <input
            id="spec-template-search"
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Tìm theo tên mẫu"
            className={inputClass}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {search.trim()
            ? `${filteredCount}/${templatesCount} mẫu`
            : `${templatesCount} mẫu`}
        </p>
      </div>

      {templates.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
          Chưa có mẫu thông số nào.{" "}
          {canCreate
            ? "Chọn “Tạo mẫu” để bắt đầu."
            : "Bạn không có quyền tạo mẫu."}
        </p>
      ) : filteredCount === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
          Không có mẫu nào khớp với “{search.trim()}”.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {paged.map((template) => (
            <li
              key={template.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 space-y-2">
                <p className="truncate font-medium">{template.name}</p>
                <div className="flex flex-wrap gap-1.5">
                  {template.fields.slice(0, 8).map((field, index) => (
                    <span
                      key={`${template.id}-${index}`}
                      className="max-w-full rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground [overflow-wrap:anywhere]"
                    >
                      {field}
                    </span>
                  ))}
                  {template.fields.length > 8 ? (
                    <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      +{template.fields.length - 8}
                    </span>
                  ) : null}
                  {template.fields.length === 0 ? (
                    <span className="text-xs text-muted-foreground">
                      Mẫu chưa có khóa nào.
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  {template.fields.length} khóa
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                {canEdit ? (
                  <button
                    type="button"
                    onClick={(event) =>
                      onEdit(template, event.currentTarget)
                    }
                    disabled={busy}
                    aria-label={`Sửa mẫu ${template.name}`}
                    className={secondaryButton}
                  >
                    Sửa
                  </button>
                ) : null}
                {canDelete ? (
                  <button
                    type="button"
                    onClick={(event) =>
                      onDelete(template, event.currentTarget)
                    }
                    disabled={busy}
                    aria-label={`Xóa mẫu ${template.name}`}
                    className={dangerButton}
                  >
                    Xóa
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {lastPage > 1 ? (
        <TablePagination
          page={currentPage}
          lastPage={lastPage}
          total={filteredCount}
          perPage={perPage}
          itemLabel="mẫu"
          onPageChange={onPageChange}
        />
      ) : null}
    </section>
  );
}
