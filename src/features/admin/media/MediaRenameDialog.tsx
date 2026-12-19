"use client";

import type { FormEventHandler } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import FormFieldError from "@/components/admin/FormFieldError";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { MediaRenameFormValues } from "@/lib/media-form-schema";

export default function MediaRenameDialog({
  open,
  register,
  errors,
  renaming,
  onSubmit,
  onClose,
}: {
  open: boolean;
  register: UseFormRegister<MediaRenameFormValues>;
  errors: FieldErrors<MediaRenameFormValues>;
  renaming: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent className="sm:max-w-[420px]">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>Đổi tên ảnh</DialogTitle>
            <DialogDescription>
              Cập nhật tên hiển thị (alt text) cho tệp media đã chọn.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-4">
            <label htmlFor="media-alt-text" className="text-sm font-medium">
              Tên ảnh
            </label>
            <Input
              id="media-alt-text"
              aria-invalid={errors.altText ? true : undefined}
              aria-describedby={
                errors.altText ? "media-alt-text-error" : undefined
              }
              {...register("altText")}
            />
            <FormFieldError
              id="media-alt-text-error"
              message={errors.altText?.message}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={renaming}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={renaming}>
              {renaming ? "Đang lưu..." : "Lưu tên"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
