"use client";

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
  secondaryButton,
} from "./spec-template-draft";

export default function SpecTemplateDeleteDialog({
  open,
  templateName,
  deleteError,
  busy,
  onConfirm,
  onCancel,
  restoreFocus,
}: {
  open: boolean;
  templateName: string;
  deleteError: string | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen || busy) return;
        onCancel();
      }}
    >
      <DialogContent
        className="max-h-[85vh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl sm:w-full sm:max-w-md"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Xóa mẫu thông số</DialogTitle>
          <DialogDescription>
            Mẫu “{templateName}” sẽ bị xóa vĩnh viễn. Sản phẩm đã dùng mẫu này
            không bị thay đổi.
          </DialogDescription>
        </DialogHeader>

        {deleteError ? (
          <p
            role="alert"
            className="rounded-md border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-sm text-[var(--app-danger)]"
          >
            {deleteError}
          </p>
        ) : null}

        <DialogFooter>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={secondaryButton}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={dangerButton}
          >
            {busy ? "Đang xóa…" : "Xóa mẫu"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
