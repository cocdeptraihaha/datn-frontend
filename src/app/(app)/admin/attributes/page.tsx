"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isAxiosError } from "axios";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TablePagination } from "@/components/admin/TablePagination";
import {
  useProductSpecTemplateCatalog,
  type ProductSpecTemplate,
} from "@/components/admin/useProductSpecTemplates";

type DraftKey = { id: string; value: string };

let draftKeySeq = 0;
const makeDraftKey = (value = ""): DraftKey => ({
  id: `key-${(draftKeySeq += 1)}`,
  value,
});

const normalizeText = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("vi");

const normalizeKey = (value: string): string =>
  value.normalize("NFC").toLocaleLowerCase("vi");

function describeError(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown; errors?: unknown } | undefined;
    if (data && typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
    if (data?.errors && typeof data.errors === "object") {
      const first = Object.values(data.errors as Record<string, unknown>).flat()[0];
      if (typeof first === "string" && first.trim()) return first;
    }
    if (error.message.trim() && !/^Request failed with status code \d+$/.test(error.message)) {
      return error.message;
    }
    return "Không thực hiện được thao tác. Vui lòng thử lại.";
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return "Không thực hiện được thao tác. Vui lòng thử lại.";
}

type ParsedDraft =
  | { ok: true; name: string; fields: string[] }
  | { ok: false; error: string };

function parseDraft(rawName: string, rawKeys: DraftKey[]): ParsedDraft {
  const name = rawName.trim();
  if (!name) return { ok: false, error: "Vui lòng nhập tên mẫu thông số." };
  if (name.length > 100) return { ok: false, error: "Tên mẫu tối đa 100 ký tự." };

  const fields: string[] = [];
  const seen = new Set<string>();

  for (const row of rawKeys) {
    const value = row.value.trim();
    if (!value) continue;
    if (value.length > 160) {
      return { ok: false, error: `Khóa "${value.slice(0, 40)}…" vượt quá 160 ký tự.` };
    }
    const fingerprint = normalizeKey(value);
    if (seen.has(fingerprint)) {
      return { ok: false, error: `Khóa "${value}" bị trùng với khóa khác.` };
    }
    seen.add(fingerprint);
    fields.push(value);
  }

  if (fields.length === 0) return { ok: false, error: "Cần ít nhất 1 khóa thông số." };
  if (fields.length > 50) return { ok: false, error: "Tối đa 50 khóa thông số." };

  return { ok: true, name, fields };
}

const primaryButton =
  "inline-flex items-center justify-center rounded-md bg-[var(--app-primary)] px-3 py-2 text-sm font-medium text-[var(--app-primary-foreground)] transition hover:bg-[var(--app-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "inline-flex items-center justify-center rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";
const dangerButton =
  "inline-flex items-center justify-center rounded-md border border-[var(--app-danger-border)] bg-background px-3 py-2 text-sm font-medium text-[var(--app-danger)] transition hover:bg-[var(--app-danger-bg)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-danger)] disabled:cursor-not-allowed disabled:opacity-50";
const inputClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)] disabled:opacity-60";

function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="admin-card rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export default function ProductSpecTemplatesPage() {
  const catalog = useProductSpecTemplateCatalog();
  return <TemplateManager key={catalog.tenantId ?? "no-tenant"} catalog={catalog} />;
}

function TemplateManager({
  catalog,
}: {
  catalog: ReturnType<typeof useProductSpecTemplateCatalog>;
}) {
  const {
    visible,
    accessLoading,
    available,
    loading,
    error,
    templates,
    canCreate,
    create,
    creating,
    canEdit,
    edit,
    editing,
    canDelete,
    remove,
    deleting,
  } = catalog;

  const [search, setSearch] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ProductSpecTemplate | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [keyDrafts, setKeyDrafts] = useState<DraftKey[]>([{ id: "initial", value: "" }]);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductSpecTemplate | null>(null);
  const [page, setPage] = useState(1);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const keyRefs = useRef(new Map<string, HTMLInputElement>());
  const focusKeyId = useRef<string | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const busy = pending || creating || editing || deleting;

  useEffect(() => {
    const id = focusKeyId.current;
    if (!id) return;
    focusKeyId.current = null;
    keyRefs.current.get(id)?.focus();
  }, [keyDrafts]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filtered = useMemo(() => {
    const needle = normalizeText(search.trim());
    if (!needle) return templates;
    return templates.filter((template) => normalizeText(template.name).includes(needle));
  }, [search, templates]);

  const perPage = 10;
  const lastPage = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, lastPage);
  const paged = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

  const showList = !accessLoading && visible && available && !loading && !error;

  const openCreate = () => {
    setEditingTemplate(null);
    setNameDraft("");
    setKeyDrafts([makeDraftKey()]);
    setEditorError(null);
    setEditorOpen(true);
  };

  const openEdit = (template: ProductSpecTemplate) => {
    setEditingTemplate(template);
    setNameDraft(template.name);
    setKeyDrafts((template.fields.length ? template.fields : [""]).map((value) => makeDraftKey(value)));
    setEditorError(null);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    if (busy) return;
    setEditorOpen(false);
    setEditingTemplate(null);
    setEditorError(null);
  };

  const addKeyRow = () => {
    const row = makeDraftKey();
    focusKeyId.current = row.id;
    setKeyDrafts((rows) => [...rows, row]);
  };

  const updateKeyRow = (id: string, value: string) => {
    setKeyDrafts((rows) => rows.map((row) => (row.id === id ? { ...row, value } : row)));
    setEditorError("");
  };

  const removeKeyRow = (id: string) => {
    setKeyDrafts((rows) => rows.filter((row) => row.id !== id));
  };

  const handleNameChange = (event: { target: { value: string } }) => {
    setNameDraft(event.target.value);
    setEditorError("");
  };

  const submitEditor = async () => {
    const parsed = parseDraft(nameDraft, keyDrafts);
    if (!parsed.ok) {
      setEditorError(parsed.error);
      return;
    }
    setEditorError(null);
    setPending(true);
    try {
      if (editingTemplate) {
        await edit(editingTemplate.id, parsed.name, parsed.fields);
        setToast(`Đã cập nhật mẫu "${parsed.name}".`);
      } else {
        await create(parsed.name, parsed.fields);
        setToast(`Đã tạo mẫu "${parsed.name}".`);
      }
      setEditorOpen(false);
      setEditingTemplate(null);
    } catch (cause) {
      setEditorError(describeError(cause));
    } finally {
      setPending(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    setPending(true);
    try {
      await remove(deleteTarget.id);
      setToast(`Đã xóa mẫu "${deleteTarget.name}".`);
      setDeleteTarget(null);
      setPage((prev) =>
        Math.min(prev, Math.max(1, Math.ceil((filtered.length - 1) / perPage))),
      );
    } catch (cause) {
      setDeleteError(describeError(cause));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 text-foreground sm:p-6">
      <header className="admin-card flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Mẫu thông số sản phẩm</h1>
          <p className="max-w-prose text-sm text-muted-foreground">
            Tạo các bộ khóa thông số dùng lại được cho nhiều sản phẩm. Giá trị cụ thể của từng sản phẩm được nhập
            riêng trong biểu mẫu sản phẩm.
          </p>
        </div>
        {canCreate ? (
          <button
            type="button"
            onClick={(event) => {
              openerRef.current = event.currentTarget;
              openCreate();
            }}
            disabled={!showList || busy}
            className={primaryButton}
          >
            Tạo mẫu
          </button>
        ) : null}
      </header>

      <div
        role="status"
        aria-live="polite"
        className={
          toast
            ? "rounded-md border border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)] bg-[var(--app-accent)] px-3 py-2 text-sm text-[var(--app-accent-foreground)]"
            : "sr-only"
        }
      >
        {toast ?? ""}
      </div>

      {accessLoading ? (
        <Notice>Đang kiểm tra quyền truy cập…</Notice>
      ) : !visible ? (
        <Notice>Bạn không có quyền truy cập trang mẫu thông số sản phẩm.</Notice>
      ) : !available ? (
        <Notice>Tính năng mẫu thông số chưa khả dụng cho cửa hàng này.</Notice>
      ) : error ? (
        <Notice>Không tải được danh sách mẫu thông số. Vui lòng thử lại.</Notice>
      ) : loading ? (
        <Notice>Đang tải danh sách mẫu…</Notice>
      ) : (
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
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo tên mẫu"
                className={inputClass}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {search.trim() ? `${filtered.length}/${templates.length} mẫu` : `${templates.length} mẫu`}
            </p>
          </div>

          {templates.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
              Chưa có mẫu thông số nào.{" "}
              {canCreate ? "Chọn “Tạo mẫu” để bắt đầu." : "Bạn không có quyền tạo mẫu."}
            </p>
          ) : filtered.length === 0 ? (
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
                        <span className="text-xs text-muted-foreground">Mẫu chưa có khóa nào.</span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">{template.fields.length} khóa</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          openerRef.current = event.currentTarget;
                          openEdit(template);
                        }}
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
                        onClick={(event) => {
                          openerRef.current = event.currentTarget;
                          setDeleteError(null);
                          setDeleteTarget(template);
                        }}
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
              total={filtered.length}
              perPage={perPage}
              itemLabel="mẫu"
              onPageChange={setPage}
            />
          ) : null}
        </section>
      )}

      <Dialog
        open={editorOpen}
        onOpenChange={(open) => {
          if (!open) closeEditor();
        }}
      >
        <DialogContent
          className="max-h-[85vh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl sm:w-full sm:max-w-xl"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const opener = openerRef.current;
            if (opener && opener.isConnected) {
              opener.focus();
            } else {
              document
                .querySelector<HTMLInputElement>('input[placeholder*="Tìm"], input[type="search"]')
                ?.focus();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Sửa mẫu thông số" : "Tạo mẫu thông số"}</DialogTitle>
            <DialogDescription>
              Chỉ lưu tên mẫu và danh sách khóa theo thứ tự. Người bán tự nhập giá trị thông số trong biểu mẫu sản
              phẩm.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="spec-template-name" className="text-sm font-medium">
                Tên mẫu
              </label>
              <input
                id="spec-template-name"
                value={nameDraft}
                onChange={handleNameChange}
                maxLength={100}
                autoFocus
                disabled={busy}
                className={inputClass}
                placeholder="Ví dụ: Thông số điện thoại"
              />
              <p className="text-xs text-muted-foreground">{nameDraft.trim().length}/100 ký tự</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span id="spec-template-keys-label" className="text-sm font-medium">
                  Khóa thông số (theo thứ tự)
                </span>
                <button
                  type="button"
                  onClick={addKeyRow}
                  disabled={busy || keyDrafts.length >= 50}
                  className={secondaryButton}
                >
                  Thêm khóa
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                Từ 1 đến 50 khóa, mỗi khóa tối đa 160 ký tự. Không nhập giá trị mẫu tại đây.
              </p>
              <ul aria-labelledby="spec-template-keys-label" className="space-y-2">
                {keyDrafts.map((row, index) => (
                  <li key={row.id} className="flex items-center gap-2">
                    <span className="w-6 shrink-0 text-right text-xs text-muted-foreground">{index + 1}.</span>
                    <input
                      ref={(element) => {
                        if (element) keyRefs.current.set(row.id, element);
                        else keyRefs.current.delete(row.id);
                      }}
                      value={row.value}
                      onChange={(event) => updateKeyRow(row.id, event.target.value)}
                      maxLength={160}
                      disabled={busy}
                      aria-label={`Khóa ${index + 1}`}
                      placeholder="Tên khóa, ví dụ: Dung lượng pin"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => removeKeyRow(row.id)}
                      disabled={busy}
                      aria-label={`Xóa khóa ${index + 1}`}
                      className={dangerButton}
                    >
                      Bỏ
                    </button>
                  </li>
                ))}
              </ul>
              {keyDrafts.length === 0 ? (
                <p className="text-xs text-muted-foreground">Chưa có khóa nào. Chọn “Thêm khóa” để bắt đầu.</p>
              ) : null}
            </div>

            {editorError ? (
              <p role="alert" className="rounded-md border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-sm text-[var(--app-danger)]">
                {editorError}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <button type="button" onClick={closeEditor} disabled={busy} className={secondaryButton}>
              Hủy
            </button>
            <button type="button" onClick={submitEditor} disabled={busy} className={primaryButton}>
              {busy ? "Đang lưu…" : editingTemplate ? "Lưu thay đổi" : "Tạo mẫu"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (open || busy) return;
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      >
        <DialogContent
          className="max-h-[85vh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl sm:w-full sm:max-w-md"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const opener = openerRef.current;
            if (opener && opener.isConnected) {
              opener.focus();
            } else {
              document
                .querySelector<HTMLInputElement>('input[placeholder*="Tìm"], input[type="search"]')
                ?.focus();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Xóa mẫu thông số</DialogTitle>
            <DialogDescription>
              Mẫu “{deleteTarget?.name ?? ""}” sẽ bị xóa vĩnh viễn. Sản phẩm đã dùng mẫu này không bị thay đổi.
            </DialogDescription>
          </DialogHeader>

          {deleteError ? (
            <p role="alert" className="rounded-md border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-sm text-[var(--app-danger)]">
              {deleteError}
            </p>
          ) : null}

          <DialogFooter>
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError(null);
              }}
              disabled={busy}
              className={secondaryButton}
            >
              Hủy
            </button>
            <button type="button" onClick={confirmDelete} disabled={busy} className={dangerButton}>
              {busy ? "Đang xóa…" : "Xóa mẫu"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
