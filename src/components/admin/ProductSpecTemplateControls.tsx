"use client";

import { isAxiosError } from "axios";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  mapSpecTemplateApiErrors,
  parseSpecTemplateLabels,
  specTemplateNameSchema,
  specTemplateSchema,
  type SpecTemplateFormValues,
} from "@/lib/product-form-schema";
import useProductSpecTemplates, { type ProductSpecRow, type ProductSpecTemplate } from "./useProductSpecTemplates";

const inputClass =
  "min-w-0 rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1.5 text-sm text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)] outline-none focus:border-[var(--app-focus)] focus:ring-1 focus:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";
const primaryButtonClass =
  "rounded-md bg-[var(--app-primary)] px-3 py-1.5 text-sm font-medium text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButtonClass =
  "rounded-md border border-[var(--app-border)] px-3 py-1.5 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] disabled:cursor-not-allowed disabled:opacity-50";
const toggleButtonClass =
  "rounded-md border border-[var(--app-primary)] px-3 py-1.5 text-sm font-medium text-[var(--app-primary)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] disabled:cursor-not-allowed disabled:opacity-50";
const rowActionButtonClass =
  "rounded-md px-2 py-1 text-xs font-medium text-[var(--app-muted-foreground)] hover:bg-[var(--app-card)] hover:text-[var(--app-card-foreground)] disabled:cursor-not-allowed disabled:opacity-50";

function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as { errors?: Record<string, string[] | string>; message?: string } | undefined;
  for (const key of ["name", "fields", "labels"]) {
    const value = data?.errors?.[key];
    const first = Array.isArray(value) ? value[0] : value;
    if (typeof first === "string" && first.trim().length > 0) return first;
  }
  return typeof data?.message === "string" && data.message.trim().length > 0 ? data.message : fallback;
}

const saveTemplateSchema = z.object({ name: specTemplateNameSchema });

type SaveTemplateValues = z.infer<typeof saveTemplateSchema>;

export default function ProductSpecTemplateControls({ specs, setSpecs, children }: { specs: ProductSpecRow[]; setSpecs: Dispatch<SetStateAction<ProductSpecRow[]>>; children?: ReactNode }) {
  const { visible, available, error, loading, templates, apply, canSave, save, saving, canEdit, canDelete, editing, edit, remove, deleting, tenantId } = useProductSpecTemplates(
    specs,
    setSpecs,
  );
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm<SaveTemplateValues>({
    resolver: zodResolver(saveTemplateSchema),
    defaultValues: { name: "" },
    mode: "onTouched",
  });
  const nameValue = useWatch({ control, name: "name" });

  if (!visible) return <>{children}</>;

  if (!available || error) {
    return (
      <div className="space-y-2">
        {children}
        <p className="text-sm text-[var(--app-muted-foreground)]">{available ? "Không tải được mẫu thông số." : "Mẫu thông số chưa được bật cho cửa hàng này."}</p>
      </div>
    );
  }

  const onSave = async (values: SaveTemplateValues) => {
    if (!canSave || saving) return;
    setFormError(null);
    try {
      await save(values.name.trim());
      toast.success("Đã lưu mẫu thông số.");
      setFormOpen(false);
      reset({ name: "" });
    } catch (saveFailure) {
      const mapped = mapSpecTemplateApiErrors(
        (saveFailure as { response?: { data?: { errors?: Record<string, string[] | string> } } })
          .response?.data?.errors,
      );
      // This panel only owns the name field; any other server message is shown
      // as a form-level error below.
      for (const field of mapped.fields) {
        if (field.path === "name") {
          setError("name", { type: "server", message: field.message });
        }
      }
      setFormError(
        mapped.fields.length > 0
          ? null
          : getApiErrorMessage(saveFailure, "Không lưu được mẫu thông số."),
      );
    }
  };

  return (
    <div className="space-y-3">
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger asChild>
          <button type="button" className={toggleButtonClass}>Chọn mẫu</button>
        </DialogTrigger>
        <DialogContent className="flex max-h-[min(90vh,44rem)] w-[calc(100vw_-_2rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-popover)] p-0 text-[var(--app-popover-foreground)] sm:w-full">
          <TemplatePickerPanel
            key={tenantId ?? "anonymous"}
            templates={templates}
            loading={loading}
            canEdit={canEdit}
            canDelete={canDelete}
            editing={editing}
            deleting={deleting}
            onApply={(id) => apply(String(id))}
            onEdit={edit}
            onRemove={remove}
            onClose={() => setDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
      {children}
      <div className="flex items-center justify-end">
        <button type="button" aria-expanded={formOpen} className={toggleButtonClass} disabled={!canSave || saving} onClick={() => { setFormOpen((open) => !open); setFormError(null); reset({ name: "" }); }}>
          Lưu làm mẫu
        </button>
      </div>

      {formOpen ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] p-3">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="spec-template-name" className="sr-only">Tên mẫu</label>
            <input
              id="spec-template-name"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "spec-template-name-error" : undefined}
              className={inputClass}
              maxLength={100}
              placeholder="Tên mẫu"
              type="text"
              {...register("name")}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void handleSubmit(onSave)(); } }}
            />
            <FormFieldError id="spec-template-name-error" message={errors.name?.message} />
          </div>
          <button type="button" className={primaryButtonClass} disabled={!canSave || saving || nameValue.trim().length === 0} onClick={() => void handleSubmit(onSave)()}>
            {saving ? "Đang lưu..." : "Lưu mẫu"}
          </button>
          <button type="button" className={secondaryButtonClass} disabled={saving} onClick={() => { setFormOpen(false); setFormError(null); reset({ name: "" }); }}>
            Hủy
          </button>
          {formError ? <p role="alert" className="w-full text-sm text-[var(--app-danger)]">{formError}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

function TemplatePickerPanel({ templates, loading, canEdit, canDelete, editing, deleting, onApply, onEdit, onRemove, onClose }: {
  templates: ProductSpecTemplate[]; loading: boolean; canEdit: boolean; canDelete: boolean; editing: boolean; deleting: boolean;
  onApply: (id: number) => void; onEdit: (id: number, name: string, fields: string[]) => Promise<void>; onRemove: (id: number) => Promise<void>; onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<SpecTemplateFormValues>({
    resolver: zodResolver(specTemplateSchema),
    defaultValues: { name: "", labels: "" },
    mode: "onTouched",
  });

  const filtered = useMemo(() => {
    const needle = normalizeText(query);
    return needle.length === 0 ? templates : templates.filter((template) => normalizeText(template.name).includes(needle));
  }, [query, templates]);

  const deleteTarget = deleteId === null ? null : templates.find((item) => item.id === deleteId) ?? null;

  const startEdit = (template: ProductSpecTemplate) => {
    setDeleteId(null);
    setFormError(null);
    setEditingId(template.id);
    reset({ name: template.name, labels: template.fields.join("\n") });
  };

  const handleEditSave = async (values: SpecTemplateFormValues) => {
    if (editingId === null || editing) return;
    const parsed = parseSpecTemplateLabels(values.labels);
    if (parsed.error) return setFormError(parsed.error);
    setFormError(null);
    try {
      await onEdit(editingId, values.name.trim(), parsed.labels);
      toast.success("Đã cập nhật mẫu thông số.");
      setEditingId(null);
    } catch (failure) {
      const mapped = mapSpecTemplateApiErrors(
        (failure as { response?: { data?: { errors?: Record<string, string[] | string> } } })
          .response?.data?.errors,
      );
      for (const field of mapped.fields) {
        setError(field.path as "name" | "labels", { type: "server", message: field.message });
      }
      setFormError(
        mapped.fields.length > 0
          ? null
          : getApiErrorMessage(failure, "Không cập nhật được mẫu thông số."),
      );
    }
  };

  const handleDelete = async () => {
    if (deleteId === null || deleting) return;
    setFormError(null);
    try {
      await onRemove(deleteId);
      toast.success("Đã xóa mẫu thông số.");
      setSelectedId((current) => (current === deleteId ? null : current));
      setDeleteId(null);
    } catch (failure) {
      setFormError(getApiErrorMessage(failure, "Không xóa được mẫu thông số."));
    }
  };

  return (
    <>
      <DialogHeader className="shrink-0 border-b border-[var(--app-border)] px-5 py-4 text-left">
        <DialogTitle className="text-base font-semibold text-[var(--app-popover-foreground)]">Mẫu thông số</DialogTitle>
        <DialogDescription className="text-sm text-[var(--app-muted-foreground)]">Chọn một mẫu rồi bấm “Áp dụng mẫu” để điền vào sản phẩm hiện tại.</DialogDescription>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {editingId !== null ? (
          <section className="space-y-3 rounded-xl border border-[var(--app-primary)] bg-[var(--app-accent)] p-4">
            <h3 className="text-sm font-semibold text-[var(--app-accent-foreground)]">Sửa mẫu thông số</h3>
            <div className="block space-y-1 text-sm text-[var(--app-accent-foreground)]">
              <label htmlFor="spec-template-edit-name" className="block">Tên mẫu</label>
              <input
                id="spec-template-edit-name"
                className={`${inputClass} w-full`}
                maxLength={100}
                type="text"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "spec-template-edit-name-error" : undefined}
                {...register("name")}
                onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void handleSubmit(handleEditSave)(); } }}
              />
              <FormFieldError id="spec-template-edit-name-error" message={errors.name?.message} />
            </div>
            <div className="block space-y-1 text-sm text-[var(--app-accent-foreground)]">
              <label htmlFor="spec-template-edit-labels" className="block">Nhãn thông số, mỗi dòng một nhãn</label>
              <textarea
                id="spec-template-edit-labels"
                className={`${inputClass} min-h-32 w-full`}
                rows={6}
                aria-invalid={errors.labels ? true : undefined}
                aria-describedby={errors.labels ? "spec-template-edit-labels-error" : undefined}
                {...register("labels")}
              />
              <FormFieldError id="spec-template-edit-labels-error" message={errors.labels?.message} />
            </div>
            <p className="text-xs text-[var(--app-muted-foreground)]">Tối đa 50 nhãn, mỗi nhãn 160 ký tự.</p>
            {formError ? <p role="alert" className="text-sm text-[var(--app-danger)]">{formError}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primaryButtonClass} disabled={editing} onClick={() => void handleSubmit(handleEditSave)()}>{editing ? "Đang lưu..." : "Lưu thay đổi"}</button>
              <button type="button" className={secondaryButtonClass} disabled={editing} onClick={() => { setEditingId(null); setFormError(null); }}>Hủy</button>
            </div>
          </section>
        ) : deleteId !== null ? (
          <section className="space-y-3 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-4">
            <h3 className="text-sm font-semibold text-[var(--app-danger)]">Xóa mẫu thông số</h3>
            <p className="text-sm text-[var(--app-danger)]">Xóa mẫu “{deleteTarget?.name ?? ""}”? Thông số đã lưu trên sản phẩm vẫn được giữ.</p>
            {formError ? <p role="alert" className="text-sm text-[var(--app-danger)]">{formError}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="rounded-md bg-[var(--app-danger)] px-3 py-1.5 text-sm font-medium text-[var(--app-card)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50" disabled={deleting} onClick={() => void handleDelete()}>{deleting ? "Đang xóa..." : "Xóa mẫu"}</button>
              <button type="button" className={secondaryButtonClass} disabled={deleting} onClick={() => setDeleteId(null)}>Hủy</button>
            </div>
          </section>
        ) : (
          <div className="space-y-3">
            <input aria-label="Tìm mẫu thông số" className={`${inputClass} w-full`} placeholder="Tìm theo tên mẫu..." type="search" value={query}
              onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
            {loading ? (
              <p className="rounded-xl bg-[var(--app-muted)] px-4 py-6 text-center text-sm text-[var(--app-muted-foreground)]">Đang tải mẫu thông số...</p>
            ) : templates.length === 0 ? (
              <p className="rounded-xl bg-[var(--app-muted)] px-4 py-6 text-center text-sm text-[var(--app-muted-foreground)]">Chưa có mẫu thông số nào. Dùng “Lưu làm mẫu” để tạo mẫu đầu tiên.</p>
            ) : filtered.length === 0 ? (
              <p className="rounded-xl bg-[var(--app-muted)] px-4 py-6 text-center text-sm text-[var(--app-muted-foreground)]">Không tìm thấy mẫu phù hợp.</p>
            ) : (
              <ul className="space-y-2">
                {filtered.map((template) => (
                  <li key={template.id} className={`flex items-start gap-2 rounded-xl border p-3 transition-colors ${template.id === selectedId ? "border-[var(--app-primary)] bg-[var(--app-accent)]" : "border-[var(--app-border)] bg-[var(--app-muted)] hover:border-[var(--app-primary)]"}`}>
                    <button type="button" aria-pressed={template.id === selectedId} className="min-w-0 flex-1 text-left" onClick={() => setSelectedId(template.id)}>
                      <span className={`block truncate text-sm font-medium ${template.id === selectedId ? "text-[var(--app-accent-foreground)]" : "text-[var(--app-card-foreground)]"}`}>{template.name}</span>
                      <span className={`mt-0.5 block truncate text-xs ${template.id === selectedId ? "text-[var(--app-accent-foreground)]" : "text-[var(--app-muted-foreground)]"}`}>{template.fields.length} nhãn{template.fields.length > 0 ? `: ${template.fields.slice(0, 3).join(" · ")}` : ""}</span>
                    </button>
                    {canEdit ? <button type="button" aria-label={`Sửa mẫu ${template.name}`} className={`${rowActionButtonClass} inline-flex min-h-11 min-w-11 items-center justify-center`} disabled={editing || deleting} onClick={() => startEdit(template)}>Sửa</button> : null}
                    {canDelete ? (
                      <button type="button" aria-label={`Xóa mẫu ${template.name}`} className={`${rowActionButtonClass} inline-flex min-h-11 min-w-11 items-center justify-center text-[var(--app-danger)] hover:text-[var(--app-danger)]`} disabled={editing || deleting} onClick={() => { setFormError(null); setEditingId(null); setDeleteId(template.id); }}>Xóa</button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {editingId === null && deleteId === null ? (
        <DialogFooter className="shrink-0 border-t border-[var(--app-border)] bg-[var(--app-muted)] px-5 py-3 sm:justify-between">
          <p className="text-xs text-[var(--app-muted-foreground)]">{selectedId === null || !filtered.some((template) => template.id === selectedId) ? "Chưa chọn mẫu" : "Mẫu sẽ thay danh sách nhãn hiện tại."}</p>
          <button type="button" className={primaryButtonClass} disabled={selectedId === null || loading || editing || deleting || !filtered.some((template) => template.id === selectedId)} onClick={() => { if (selectedId !== null) { onApply(selectedId); onClose(); } }}>
            Áp dụng mẫu
          </button>
        </DialogFooter>
      ) : null}
    </>
  );
}
