"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  useProductSpecTemplateCatalog,
  type ProductSpecTemplate,
} from "@/components/admin/useProductSpecTemplates";
import SpecTemplateDeleteDialog from "./SpecTemplateDeleteDialog";
import SpecTemplateEditorDialog from "./SpecTemplateEditorDialog";
import SpecTemplateListSection from "./SpecTemplateListSection";
import {
  describeError,
  makeDraftKey,
  normalizeText,
  parseDraft,
  primaryButton,
  type DraftKey,
} from "./spec-template-draft";

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="admin-card rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export default function SpecTemplateManager({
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
  const [editingTemplate, setEditingTemplate] =
    useState<ProductSpecTemplate | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [keyDrafts, setKeyDrafts] = useState<DraftKey[]>([
    { id: "initial", value: "" },
  ]);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [deleteTarget, setDeleteTarget] =
    useState<ProductSpecTemplate | null>(null);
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
    return templates.filter((template) =>
      normalizeText(template.name).includes(needle),
    );
  }, [search, templates]);

  const perPage = 10;
  const lastPage = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, lastPage);
  const paged = filtered.slice(
    (currentPage - 1) * perPage,
    currentPage * perPage,
  );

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
    setKeyDrafts(
      (template.fields.length ? template.fields : [""]).map((value) =>
        makeDraftKey(value),
      ),
    );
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
    setKeyDrafts((rows) =>
      rows.map((row) => (row.id === id ? { ...row, value } : row)),
    );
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

  const restoreFocus = () => {
    const opener = openerRef.current;
    if (opener && opener.isConnected) {
      opener.focus();
    } else {
      document
        .querySelector<HTMLInputElement>(
          'input[placeholder*="Tìm"], input[type="search"]',
        )
        ?.focus();
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 text-foreground sm:p-6">
      <header className="admin-card flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">
            Mẫu thông số sản phẩm
          </h1>
          <p className="max-w-prose text-sm text-muted-foreground">
            Tạo các bộ khóa thông số dùng lại được cho nhiều sản phẩm. Giá trị
            cụ thể của từng sản phẩm được nhập riêng trong biểu mẫu sản phẩm.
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
        <Notice>
          Không tải được danh sách mẫu thông số. Vui lòng thử lại.
        </Notice>
      ) : loading ? (
        <Notice>Đang tải danh sách mẫu…</Notice>
      ) : (
        <SpecTemplateListSection
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          templatesCount={templates.length}
          filteredCount={filtered.length}
          templates={templates}
          paged={paged}
          currentPage={currentPage}
          lastPage={lastPage}
          perPage={perPage}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          busy={busy}
          onEdit={(template, opener) => {
            openerRef.current = opener;
            openEdit(template);
          }}
          onDelete={(template, opener) => {
            openerRef.current = opener;
            setDeleteError(null);
            setDeleteTarget(template);
          }}
          onPageChange={setPage}
        />
      )}

      <SpecTemplateEditorDialog
        open={editorOpen}
        editingTemplate={editingTemplate}
        nameDraft={nameDraft}
        keyDrafts={keyDrafts}
        editorError={editorError}
        busy={busy}
        keyRefs={keyRefs}
        onNameChange={handleNameChange}
        onUpdateKey={updateKeyRow}
        onAddKey={addKeyRow}
        onRemoveKey={removeKeyRow}
        onSubmit={submitEditor}
        onClose={closeEditor}
        restoreFocus={restoreFocus}
      />

      <SpecTemplateDeleteDialog
        open={deleteTarget !== null}
        templateName={deleteTarget?.name ?? ""}
        deleteError={deleteError}
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        restoreFocus={restoreFocus}
      />
    </div>
  );
}
