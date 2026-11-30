"use client";

import { isAxiosError } from "axios";
import { useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import useProductSpecTemplates, { type ProductSpecRow, type ProductSpecTemplate } from "./useProductSpecTemplates";

const inputClass =
  "min-w-0 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50";
const primaryButtonClass =
  "rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButtonClass =
  "rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const toggleButtonClass =
  "rounded-md border border-emerald-600 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50";
const rowActionButtonClass =
  "rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50";

const MAX_NAME_LENGTH = 100;
const MAX_LABELS = 50;
const MAX_LABEL_LENGTH = 160;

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

function parseLabels(value: string): { labels: string[]; error: string | null } {
  const lines = value.split("\n");
  const labels: string[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line.length === 0) {
      if (labels.length === 0 || lines.slice(index + 1).some((rest) => rest.trim().length > 0)) {
        return { labels: [], error: `Dòng ${index + 1} không được để trống.` };
      }
      continue;
    }
    if (line.length > MAX_LABEL_LENGTH) return { labels: [], error: `Dòng ${index + 1} vượt quá ${MAX_LABEL_LENGTH} ký tự.` };
    const key = line.trim().normalize("NFC").toLowerCase();
    if (seen.has(key)) return { labels: [], error: `Nhãn “${line}” bị trùng.` };
    seen.add(key);
    labels.push(line);
  }
  if (labels.length === 0) return { labels: [], error: "Cần ít nhất một nhãn." };
  if (labels.length > MAX_LABELS) return { labels: [], error: `Chỉ được tối đa ${MAX_LABELS} nhãn.` };
  return { labels, error: null };
}

export default function ProductSpecTemplateControls({ specs, setSpecs, children }: { specs: ProductSpecRow[]; setSpecs: Dispatch<SetStateAction<ProductSpecRow[]>>; children?: ReactNode }) {
  const { visible, available, error, loading, templates, apply, canSave, save, saving, canEdit, canDelete, editing, edit, remove, deleting, tenantId } = useProductSpecTemplates(
    specs,
    setSpecs,
  );
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  if (!visible) return <>{children}</>;

  if (!available || error) {
    return (
      <div className="space-y-2">
        {children}
        <p className="text-sm text-slate-500">{available ? "Không tải được mẫu thông số." : "Mẫu thông số chưa được bật cho cửa hàng này."}</p>
      </div>
    );
  }

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!canSave || saving) return;
    if (trimmed.length === 0) return setSaveError("Tên mẫu không được để trống.");
    if (trimmed.length > MAX_NAME_LENGTH) return setSaveError(`Tên mẫu tối đa ${MAX_NAME_LENGTH} ký tự.`);
    setSaveError(null);
    try {
      await save(trimmed);
      toast.success("Đã lưu mẫu thông số.");
      setFormOpen(false);
      setName("");
    } catch (saveFailure) {
      setSaveError(getApiErrorMessage(saveFailure, "Không lưu được mẫu thông số."));
    }
  };

  return (
    <div className="space-y-3">
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger asChild>
          <button type="button" className={toggleButtonClass}>Chọn mẫu</button>
        </DialogTrigger>
        <DialogContent className="flex max-h-[min(90vh,44rem)] w-[calc(100vw_-_2rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-2xl border-border bg-background p-0 sm:w-full">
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
        <button type="button" aria-expanded={formOpen} className={toggleButtonClass} disabled={!canSave || saving} onClick={() => { setFormOpen((open) => !open); setSaveError(null); }}>
          Lưu làm mẫu
        </button>
      </div>

      {formOpen ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/30 p-3">
          <input aria-label="Tên mẫu" aria-invalid={saveError !== null} className={inputClass} maxLength={MAX_NAME_LENGTH} placeholder="Tên mẫu" type="text" value={name}
            onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void handleSave(); } }} />
          <button type="button" className={primaryButtonClass} disabled={!canSave || saving || name.trim().length === 0} onClick={() => void handleSave()}>
            {saving ? "Đang lưu..." : "Lưu mẫu"}
          </button>
          <button type="button" className={secondaryButtonClass} disabled={saving} onClick={() => { setFormOpen(false); setName(""); setSaveError(null); }}>
            Hủy
          </button>
          {saveError ? <p role="alert" className="w-full text-sm text-rose-600">{saveError}</p> : null}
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
  const [editName, setEditName] = useState("");
  const [editLabels, setEditLabels] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const needle = normalizeText(query);
    return needle.length === 0 ? templates : templates.filter((template) => normalizeText(template.name).includes(needle));
  }, [query, templates]);

  const deleteTarget = deleteId === null ? null : templates.find((item) => item.id === deleteId) ?? null;

  const startEdit = (template: ProductSpecTemplate) => {
    setDeleteId(null);
    setFormError(null);
    setEditingId(template.id);
    setEditName(template.name);
    setEditLabels(template.fields.join("\n"));
  };

  const handleEditSave = async () => {
    if (editingId === null || editing) return;
    const trimmed = editName.trim();
    if (trimmed.length === 0) return setFormError("Tên mẫu không được để trống.");
    if (trimmed.length > MAX_NAME_LENGTH) return setFormError(`Tên mẫu tối đa ${MAX_NAME_LENGTH} ký tự.`);
    const parsed = parseLabels(editLabels);
    if (parsed.error) return setFormError(parsed.error);
    setFormError(null);
    try {
      await onEdit(editingId, trimmed, parsed.labels);
      toast.success("Đã cập nhật mẫu thông số.");
      setEditingId(null);
    } catch (failure) {
      setFormError(getApiErrorMessage(failure, "Không cập nhật được mẫu thông số."));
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
      <DialogHeader className="shrink-0 border-b border-border px-5 py-4 text-left">
        <DialogTitle className="text-base font-semibold text-foreground">Mẫu thông số</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">Chọn một mẫu rồi bấm “Áp dụng mẫu” để điền vào sản phẩm hiện tại.</DialogDescription>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {editingId !== null ? (
          <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <h3 className="text-sm font-semibold text-emerald-900">Sửa mẫu thông số</h3>
            <label className="block space-y-1 text-sm text-slate-700">
              <span>Tên mẫu</span>
              <input className={`${inputClass} w-full`} maxLength={MAX_NAME_LENGTH} type="text" value={editName}
                onChange={(event) => setEditName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
            </label>
            <label className="block space-y-1 text-sm text-slate-700">
              <span>Nhãn thông số, mỗi dòng một nhãn</span>
              <textarea className={`${inputClass} min-h-32 w-full`} rows={6} value={editLabels} onChange={(event) => setEditLabels(event.target.value)} />
            </label>
            <p className="text-xs text-muted-foreground">Tối đa {MAX_LABELS} nhãn, mỗi nhãn {MAX_LABEL_LENGTH} ký tự.</p>
            {formError ? <p role="alert" className="text-sm text-rose-600">{formError}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primaryButtonClass} disabled={editing} onClick={() => void handleEditSave()}>{editing ? "Đang lưu..." : "Lưu thay đổi"}</button>
              <button type="button" className={secondaryButtonClass} disabled={editing} onClick={() => setEditingId(null)}>Hủy</button>
            </div>
          </section>
        ) : deleteId !== null ? (
          <section className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/60 p-4">
            <h3 className="text-sm font-semibold text-rose-900">Xóa mẫu thông số</h3>
            <p className="text-sm text-slate-700">Xóa mẫu “{deleteTarget?.name ?? ""}”? Thông số đã lưu trên sản phẩm vẫn được giữ.</p>
            {formError ? <p role="alert" className="text-sm text-rose-600">{formError}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="rounded-md bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50" disabled={deleting} onClick={() => void handleDelete()}>{deleting ? "Đang xóa..." : "Xóa mẫu"}</button>
              <button type="button" className={secondaryButtonClass} disabled={deleting} onClick={() => setDeleteId(null)}>Hủy</button>
            </div>
          </section>
        ) : (
          <div className="space-y-3">
            <input aria-label="Tìm mẫu thông số" className={`${inputClass} w-full`} placeholder="Tìm theo tên mẫu..." type="search" value={query}
              onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
            {loading ? (
              <p className="rounded-xl bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground">Đang tải mẫu thông số...</p>
            ) : templates.length === 0 ? (
              <p className="rounded-xl bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground">Chưa có mẫu thông số nào. Dùng “Lưu làm mẫu” để tạo mẫu đầu tiên.</p>
            ) : filtered.length === 0 ? (
              <p className="rounded-xl bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground">Không tìm thấy mẫu phù hợp.</p>
            ) : (
              <ul className="space-y-2">
                {filtered.map((template) => (
                  <li key={template.id} className={`flex items-start gap-2 rounded-xl border p-3 transition-colors ${template.id === selectedId ? "border-emerald-400 bg-emerald-50/70" : "border-border bg-muted/30 hover:bg-muted/50"}`}>
                    <button type="button" aria-pressed={template.id === selectedId} className="min-w-0 flex-1 text-left" onClick={() => setSelectedId(template.id)}>
                      <span className="block truncate text-sm font-medium text-foreground">{template.name}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{template.fields.length} nhãn{template.fields.length > 0 ? `: ${template.fields.slice(0, 3).join(" · ")}` : ""}</span>
                    </button>
                    {canEdit ? <button type="button" aria-label={`Sửa mẫu ${template.name}`} className={`${rowActionButtonClass} inline-flex min-h-11 min-w-11 items-center justify-center`} disabled={editing || deleting} onClick={() => startEdit(template)}>Sửa</button> : null}
                    {canDelete ? (
                      <button type="button" aria-label={`Xóa mẫu ${template.name}`} className={`${rowActionButtonClass} inline-flex min-h-11 min-w-11 items-center justify-center text-rose-600 hover:text-rose-700`} disabled={editing || deleting} onClick={() => { setFormError(null); setEditingId(null); setDeleteId(template.id); }}>Xóa</button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {editingId === null && deleteId === null ? (
        <DialogFooter className="shrink-0 border-t border-border bg-muted/30 px-5 py-3 sm:justify-between">
          <p className="text-xs text-muted-foreground">{selectedId === null || !filtered.some((template) => template.id === selectedId) ? "Chưa chọn mẫu" : "Mẫu sẽ thay danh sách nhãn hiện tại."}</p>
          <button type="button" className={primaryButtonClass} disabled={selectedId === null || loading || editing || deleting || !filtered.some((template) => template.id === selectedId)} onClick={() => { if (selectedId !== null) { onApply(selectedId); onClose(); } }}>
            Áp dụng mẫu
          </button>
        </DialogFooter>
      ) : null}
    </>
  );
}