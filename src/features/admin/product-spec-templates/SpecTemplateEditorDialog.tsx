"use client";

import type { RefObject } from "react";
import type { ProductSpecTemplate } from "@/components/admin/useProductSpecTemplates";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  dangerButton,
  inputClass,
  primaryButton,
  secondaryButton,
  type DraftKey,
} from "./spec-template-draft";

export default function SpecTemplateEditorDialog({
  open,
  editingTemplate,
  nameDraft,
  keyDrafts,
  editorError,
  busy,
  keyRefs,
  onNameChange,
  onUpdateKey,
  onAddKey,
  onRemoveKey,
  onSubmit,
  onClose,
  restoreFocus,
}: {
  open: boolean;
  editingTemplate: ProductSpecTemplate | null;
  nameDraft: string;
  keyDrafts: DraftKey[];
  editorError: string | null;
  busy: boolean;
  keyRefs: RefObject<Map<string, HTMLInputElement>>;
  onNameChange: (event: { target: { value: string } }) => void;
  onUpdateKey: (id: string, value: string) => void;
  onAddKey: () => void;
  onRemoveKey: (id: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        className="max-h-[85vh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl sm:w-full sm:max-w-xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {editingTemplate ? "Sửa mẫu thông số" : "Tạo mẫu thông số"}
          </DialogTitle>
          <DialogDescription>
            Chỉ lưu tên mẫu và danh sách khóa theo thứ tự. Người bán tự nhập
            giá trị thông số trong biểu mẫu sản phẩm.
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
              onChange={onNameChange}
              maxLength={100}
              autoFocus
              disabled={busy}
              className={inputClass}
              placeholder="Ví dụ: Thông số điện thoại"
            />
            <p className="text-xs text-muted-foreground">
              {nameDraft.trim().length}/100 ký tự
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span id="spec-template-keys-label" className="text-sm font-medium">
                Khóa thông số (theo thứ tự)
              </span>
              <button
                type="button"
                onClick={onAddKey}
                disabled={busy || keyDrafts.length >= 50}
                className={secondaryButton}
              >
                Thêm khóa
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Từ 1 đến 50 khóa, mỗi khóa tối đa 160 ký tự. Không nhập giá trị
              mẫu tại đây.
            </p>
            <ul aria-labelledby="spec-template-keys-label" className="space-y-2">
              {keyDrafts.map((row, index) => (
                <li key={row.id} className="flex items-center gap-2">
                  <span className="w-6 shrink-0 text-right text-xs text-muted-foreground">
                    {index + 1}.
                  </span>
                  <input
                    ref={(element) => {
                      if (element) keyRefs.current.set(row.id, element);
                      else keyRefs.current.delete(row.id);
                    }}
                    value={row.value}
                    onChange={(event) => onUpdateKey(row.id, event.target.value)}
                    maxLength={160}
                    disabled={busy}
                    aria-label={`Khóa ${index + 1}`}
                    placeholder="Tên khóa, ví dụ: Dung lượng pin"
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveKey(row.id)}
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
              <p className="text-xs text-muted-foreground">
                Chưa có khóa nào. Chọn “Thêm khóa” để bắt đầu.
              </p>
            ) : null}
          </div>

          {editorError ? (
            <p
              role="alert"
              className="rounded-md border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-sm text-[var(--app-danger)]"
            >
              {editorError}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className={secondaryButton}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={busy}
            className={primaryButton}
          >
            {busy ? "Đang lưu…" : editingTemplate ? "Lưu thay đổi" : "Tạo mẫu"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
