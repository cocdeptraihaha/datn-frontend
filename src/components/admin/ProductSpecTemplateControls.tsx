"use client";

import { isAxiosError } from "axios";
import { useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";

import useProductSpecTemplates, {
  type ProductSpecRow,
} from "./useProductSpecTemplates";

const inputClass =
  "min-w-0 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50";
const primaryButtonClass =
  "rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButtonClass =
  "rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const toggleButtonClass =
  "rounded-md border border-emerald-600 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50";

function getSaveErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { errors?: { name?: string[] }; message?: string }
      | undefined;
    const fieldMessage = data?.errors?.name?.[0];
    if (typeof fieldMessage === "string" && fieldMessage.trim().length > 0) {
      return fieldMessage;
    }
    if (typeof data?.message === "string" && data.message.trim().length > 0) {
      return data.message;
    }
  }
  return "Không lưu được mẫu thông số.";
}

export default function ProductSpecTemplateControls({
  specs,
  setSpecs,
}: {
  specs: ProductSpecRow[];
  setSpecs: Dispatch<SetStateAction<ProductSpecRow[]>>;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTemplateId, setDeleteTemplateId] = useState<number | null>(null);
  const {
    visible,
    available,
    error,
    loading,
    templates,
    apply,
    canSave,
    save,
    saving,
    canDelete,
    remove,
    deleting,
  } = useProductSpecTemplates(specs, setSpecs);

  if (!visible) return null;

  if (!available) {
    return (
      <p className="text-sm text-slate-500">
        Mẫu thông số chưa được bật cho cửa hàng này.
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-sm text-slate-500">Không tải được mẫu thông số.</p>
    );
  }

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!canSave || trimmed.length === 0 || saving) return;
    try {
      await save(trimmed);
      toast.success("Đã lưu mẫu thông số.");
      setFormOpen(false);
      setName("");
    } catch (saveError) {
      toast.error(getSaveErrorMessage(saveError));
    }
  };

  const handleDelete = async () => {
    if (deleteTemplateId === null || deleting) return;
    const target = templates.find((item) => item.id === deleteTemplateId);
    if (!target) return;
    const confirmed = window.confirm(
      `Xóa mẫu thông số "${target.name}"? Thông số đã lưu trên sản phẩm vẫn được giữ.`,
    );
    if (!confirmed) return;
    try {
      await remove(deleteTemplateId);
      toast.success("Đã xóa mẫu thông số.");
      setDeleteTemplateId(null);
      setDeleteOpen(false);
    } catch {
      toast.error("Không xóa được mẫu thông số. Vui lòng thử lại.");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-slate-700">
        <span>Chọn mẫu</span>
        <select
          aria-label="Chọn mẫu"
          className={inputClass}
          value=""
          disabled={loading || templates.length === 0}
          onChange={(event) => {
            const id = event.target.value;
            if (id.length > 0) apply(id);
          }}
        >
          <option value="">
            {loading ? "Đang tải..." : templates.length === 0 ? "Chưa có mẫu" : "Chọn mẫu"}
          </option>
          {templates.map((template) => (
            <option key={template.id} value={String(template.id)}>
              {template.name}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        aria-expanded={formOpen}
        className={toggleButtonClass}
        disabled={!canSave || saving}
        onClick={() => setFormOpen((open) => !open)}
      >
        Lưu làm mẫu
      </button>

      {canDelete && templates.length > 0 ? (
        <button
          type="button"
          aria-expanded={deleteOpen}
          onClick={() => setDeleteOpen((open) => !open)}
          disabled={deleting}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          Xóa mẫu
        </button>
      ) : null}

      {deleteOpen && canDelete && templates.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <span>Mẫu cần xóa</span>
            <select
              value={deleteTemplateId ?? ""}
              onChange={(event) =>
                setDeleteTemplateId(event.target.value ? Number(event.target.value) : null)
              }
              disabled={deleting}
              className="rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
            >
              <option value="">Chọn mẫu</option>
              {templates.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting || deleteTemplateId === null}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            Xóa
          </button>
        </div>
      ) : null}

      {formOpen ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <input
            aria-label="Tên mẫu"
            className={inputClass}
            maxLength={100}
            placeholder="Tên mẫu"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void handleSave();
              }
            }}
          />
          <button
            type="button"
            className={primaryButtonClass}
            disabled={!canSave || saving || name.trim().length === 0}
            onClick={() => void handleSave()}
          >
            {saving ? "Đang lưu..." : "Lưu mẫu"}
          </button>
          <button
            type="button"
            className={secondaryButtonClass}
            disabled={saving}
            onClick={() => {
              setFormOpen(false);
              setName("");
            }}
          >
            Hủy
          </button>
        </div>
      ) : null}
    </div>
  );
}
