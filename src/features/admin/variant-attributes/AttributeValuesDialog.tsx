"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEventHandler,
} from "react";
import type {
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
} from "react-hook-form";
import FormFieldError from "@/components/admin/FormFieldError";
import { TablePagination } from "@/components/admin/TablePagination";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { Edit2, Loader2, Trash2, X } from "lucide-react";
import type { AttributeValueFormValues } from "@/lib/merchant-form-schema";
import type { Attribute, AttributeValue } from "./types";

const VALUES_PER_PAGE = 5;
const colorCodeFallback = "#000000";
const colorCodePlaceholder = "#FF0000, #F0A hoặc #FF0000CC";

const normalizeSearch = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("vi");

const colorPickerValue = (colorCode: string | undefined): string => {
  const value = colorCode?.trim() ?? "";
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return `#${value
      .slice(1)
      .split("")
      .map((char) => char + char)
      .join("")}`;
  }
  if (/^#[0-9a-f]{4}$/i.test(value)) {
    return `#${value
      .slice(1, 4)
      .split("")
      .map((char) => char + char)
      .join("")}`;
  }
  if (/^#[0-9a-f]{8}$/i.test(value)) return value.slice(0, 7);
  return colorCodeFallback;
};

export default function AttributeValuesDialog({
  attribute,
  register,
  errors,
  colorCode,
  submitting,
  isPending,
  canManage,
  editingValue,
  setValue,
  onSubmit,
  onEditValue,
  onCancelEdit,
  onDeleteValue,
  onClose,
}: {
  attribute: Attribute;
  register: UseFormRegister<AttributeValueFormValues>;
  errors: FieldErrors<AttributeValueFormValues>;
  colorCode: string | undefined;
  submitting: boolean;
  isPending: boolean;
  canManage: boolean;
  editingValue: AttributeValue | null;
  setValue: UseFormSetValue<AttributeValueFormValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onEditValue: (value: AttributeValue) => void;
  onCancelEdit: () => void;
  onDeleteValue: (valueId: number) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const editPanelRef = useRef<HTMLDivElement | null>(null);
  const values = useMemo(() => attribute.values ?? [], [attribute.values]);
  const busy = submitting || isPending;

  const filteredValues = useMemo(() => {
    const needle = normalizeSearch(search.trim());
    if (!needle) return values;
    return values.filter((value) =>
      normalizeSearch(
        `${value.value ?? ""} ${value.label ?? ""} ${value.color_code ?? ""}`,
      ).includes(needle),
    );
  }, [search, values]);

  const lastPage = Math.max(1, Math.ceil(filteredValues.length / VALUES_PER_PAGE));
  const currentPage = Math.min(page, lastPage);
  const pagedValues = filteredValues.slice(
    (currentPage - 1) * VALUES_PER_PAGE,
    currentPage * VALUES_PER_PAGE,
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (submitting) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const editingValueId = editingValue?.id ?? null;
  useEffect(() => {
    if (editingValueId === null) return;
    const panel = editPanelRef.current;
    if (panel && typeof panel.scrollIntoView === "function") {
      panel.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, [editingValueId]);

  const editingUsedCount = editingValue
    ? (editingValue.products_count ?? 0)
    : 0;

  return (
    <ModalOverlay onClose={onClose} className="bg-[var(--app-overlay)]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="attribute-values-title"
        className="bg-[var(--app-popover)] text-[var(--app-popover-foreground)] rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] pb-3">
          <div className="min-w-0">
            <h2
              id="attribute-values-title"
              className="text-lg font-bold text-[var(--app-card-foreground)]"
            >
              Quản lý giá trị: {attribute.name}
            </h2>
            <p className="text-xs text-[var(--app-muted-foreground)]">
              Mã: {attribute.code}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {isPending && (
              <Loader2
                className="h-4 w-4 animate-spin text-[var(--app-muted-foreground)]"
                aria-label="Đang cập nhật"
              />
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              aria-label="Đóng quản lý giá trị"
              className="text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)] p-1 rounded-md transition-colors disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div ref={editPanelRef} className="space-y-3">
          {editingValue && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-2 text-xs text-[var(--app-warning)] space-y-1"
            >
              <p className="font-semibold">
                Đang chỉnh sửa giá trị “{editingValue.value}”.
              </p>
              {editingUsedCount > 0 ? (
                <p>
                  Cảnh báo: giá trị này đang được dùng cho{" "}
                  <strong>{editingUsedCount} sản phẩm</strong>. Thay đổi có thể
                  ảnh hưởng đến sản phẩm và biến thể đang sử dụng.
                </p>
              ) : (
                <p>Giá trị này hiện không được sản phẩm nào sử dụng.</p>
              )}
            </div>
          )}

          {canManage ? (
            <form
              onSubmit={onSubmit}
              noValidate
              className="p-4 bg-[var(--app-muted)] rounded-lg border border-[var(--app-border)] space-y-3"
            >
              <h3 className="text-xs font-semibold uppercase text-[var(--app-card-foreground)]">
                {editingValue ? "Sửa giá trị" : "Thêm giá trị mới"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="attribute-value"
                    className="block text-xs text-[var(--app-muted-foreground)] mb-1"
                  >
                    Giá trị (Value) *
                  </label>
                  <input
                    id="attribute-value"
                    type="text"
                    required
                    disabled={submitting}
                    aria-invalid={errors.value ? true : undefined}
                    aria-describedby={
                      errors.value ? "attribute-value-error" : undefined
                    }
                    {...register("value")}
                    placeholder="VD: XL, 256GB, Đỏ..."
                    className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] disabled:opacity-60"
                  />
                  <FormFieldError
                    id="attribute-value-error"
                    message={errors.value?.message}
                  />
                </div>
                <div>
                  <label
                    htmlFor="attribute-value-label"
                    className="block text-xs text-[var(--app-muted-foreground)] mb-1"
                  >
                    Nhãn (Label)
                  </label>
                  <input
                    id="attribute-value-label"
                    type="text"
                    disabled={submitting}
                    aria-invalid={errors.label ? true : undefined}
                    aria-describedby={
                      errors.label ? "attribute-value-label-error" : undefined
                    }
                    {...register("label")}
                    placeholder="VD: Extra Large..."
                    className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] disabled:opacity-60"
                  />
                  <FormFieldError
                    id="attribute-value-label-error"
                    message={errors.label?.message}
                  />
                </div>
              </div>

              {attribute.type === "color" && (
                <div>
                  <label
                    htmlFor="attribute-value-color"
                    className="block text-xs text-[var(--app-muted-foreground)] mb-1"
                  >
                    Mã màu Hex (Color Code)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Chọn màu"
                      disabled={submitting}
                      value={colorPickerValue(colorCode)}
                      onChange={(event) =>
                        setValue("color_code", event.target.value)
                      }
                      className="h-8 w-12 border border-[var(--app-input)] rounded cursor-pointer disabled:opacity-60"
                    />
                    <input
                      id="attribute-value-color"
                      type="text"
                      disabled={submitting}
                      aria-invalid={errors.color_code ? true : undefined}
                      aria-describedby={
                        errors.color_code
                          ? "attribute-value-color-error"
                          : undefined
                      }
                      {...register("color_code")}
                      placeholder={colorCodePlaceholder}
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] disabled:opacity-60"
                    />
                  </div>
                  <FormFieldError
                    id="attribute-value-color-error"
                    message={errors.color_code?.message}
                  />
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                {editingValue && (
                  <button
                    type="button"
                    onClick={onCancelEdit}
                    disabled={busy}
                    className="px-4 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] border border-[var(--app-border)] rounded transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Hủy
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-1.5 text-xs font-semibold text-[var(--app-primary-foreground)] bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] rounded transition-colors flex items-center justify-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {editingValue ? "Lưu thay đổi" : "Thêm giá trị"}
                </button>
              </div>
            </form>
          ) : (
            <p className="rounded-lg border border-dashed border-[var(--app-border)] p-4 text-xs text-[var(--app-muted-foreground)]">
              Bạn không có quyền thêm, sửa hoặc xóa giá trị thuộc tính.
            </p>
          )}
        </div>

        <section className="space-y-3">
          <div className="w-full sm:max-w-sm">
            <label
              htmlFor="attribute-value-search"
              className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1"
            >
              Tìm giá trị
            </label>
            <input
              id="attribute-value-search"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo giá trị, nhãn hoặc mã màu"
              className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
            />
          </div>

          {values.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[var(--app-border)] p-4 text-sm text-[var(--app-muted-foreground)]">
              Chưa có giá trị nào. Thêm giá trị đầu tiên ở biểu mẫu trên.
            </p>
          ) : filteredValues.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[var(--app-border)] p-4 text-sm text-[var(--app-muted-foreground)]">
              Không có giá trị nào khớp với “{search.trim()}”.
            </p>
          ) : (
            <div className="rounded-lg border border-[var(--app-border)]">
              <table className="block w-full text-left text-sm md:table">
                <thead className="hidden md:table-header-group bg-[var(--app-muted)] text-xs uppercase text-[var(--app-muted-foreground)] font-semibold border-b border-[var(--app-border)]">
                  <tr>
                    <th scope="col" className="px-3 py-2">
                      Giá trị
                    </th>
                    <th scope="col" className="px-3 py-2">
                      Nhãn
                    </th>
                    <th scope="col" className="px-3 py-2">
                      Màu
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">
                      Sản phẩm
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="block divide-y divide-[var(--app-border)] md:table-row-group">
                  {pagedValues.map((value) => {
                    const usedCount = value.products_count ?? 0;
                    const deleteDisabledReason = !canManage
                      ? "Bạn không có quyền quản lý thuộc tính."
                      : usedCount > 0
                        ? `Không thể xóa: giá trị đang được dùng cho ${usedCount} sản phẩm.`
                        : null;
                    const labelText = value.label?.trim();

                    return (
                      <tr
                        key={value.id}
                        aria-busy={isPending}
                        className="grid grid-cols-2 gap-x-4 gap-y-1.5 p-3 text-[var(--app-card-foreground)] md:table-row md:p-0"
                      >
                        <td className="col-span-2 min-w-0 md:table-cell md:px-3 md:py-2">
                          <div className="flex min-w-0 items-start gap-1.5">
                            <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                              Giá trị
                            </span>
                            <span
                              className="min-w-0 font-medium break-words [overflow-wrap:anywhere]"
                              title={value.value}
                            >
                              {value.value}
                            </span>
                          </div>
                        </td>
                        <td className="min-w-0 md:table-cell md:px-3 md:py-2">
                          <div className="flex min-w-0 items-start gap-1.5">
                            <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                              Nhãn
                            </span>
                            <span
                              className="min-w-0 truncate text-[var(--app-muted-foreground)]"
                              title={labelText || undefined}
                            >
                              {labelText || "—"}
                            </span>
                          </div>
                        </td>
                        <td className="min-w-0 md:table-cell md:px-3 md:py-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                              Màu
                            </span>
                            {value.color_code ? (
                              <span className="inline-flex min-w-0 items-center gap-1.5">
                                <span
                                  className="h-4 w-4 shrink-0 rounded-full border border-[var(--app-input)]"
                                  style={{
                                    backgroundColor: value.color_code,
                                  }}
                                  aria-hidden="true"
                                />
                                <span
                                  className="min-w-0 truncate font-mono text-xs"
                                  title={value.color_code}
                                >
                                  {value.color_code}
                                </span>
                              </span>
                            ) : (
                              <span className="text-[var(--app-muted-foreground)]">
                                —
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="min-w-0 tabular-nums md:table-cell md:px-3 md:py-2 md:text-right">
                          <div className="flex items-baseline gap-1.5 md:justify-end">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                              Dùng
                            </span>
                            <span title={`${usedCount} sản phẩm`}>
                              {usedCount}
                            </span>
                          </div>
                        </td>
                        <td className="min-w-0 md:table-cell md:px-3 md:py-2">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onEditValue(value)}
                              disabled={!canManage || busy}
                              aria-label={`Sửa giá trị ${value.value}`}
                              title={
                                canManage
                                  ? "Sửa giá trị"
                                  : "Bạn không có quyền quản lý thuộc tính."
                              }
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--app-muted-foreground)] hover:text-[var(--app-accent-foreground)] hover:bg-[var(--app-muted)] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Edit2 className="h-4 w-4" />
                              <span className="md:hidden">Sửa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteValue(value.id)}
                              disabled={
                                Boolean(deleteDisabledReason) || busy
                              }
                              aria-label={
                                deleteDisabledReason
                                  ? `Không thể xóa giá trị ${value.value}: ${deleteDisabledReason}`
                                  : `Xóa giá trị ${value.value}`
                              }
                              title={deleteDisabledReason ?? "Xóa giá trị"}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" />
                              <span className="md:hidden">Xóa</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {filteredValues.length > 0 && (
            <TablePagination
              page={currentPage}
              lastPage={lastPage}
              total={filteredValues.length}
              perPage={VALUES_PER_PAGE}
              itemLabel="giá trị"
              busy={busy}
              onPageChange={setPage}
            />
          )}
        </section>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors disabled:opacity-50"
          >
            Đóng
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}
