"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { TemplateActionKind, TemplateItem } from "./types";

const ACTION_TITLES: Record<TemplateActionKind, string> = {
  publish: "Xuất bản mẫu",
  hide: "Ẩn mẫu",
  "set-default": "Đặt mẫu mặc định",
  delete: "Xóa mẫu",
};

const ACTION_CONFIRMS: Record<TemplateActionKind, string> = {
  publish: "Xuất bản",
  hide: "Ẩn mẫu",
  "set-default": "Đặt mặc định",
  delete: "Xóa mẫu",
};

export default function TemplateActionDialog({
  kind,
  template,
  onClose,
  onDone,
}: {
  kind: TemplateActionKind;
  template: TemplateItem;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitAction = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === "delete") {
        await api.delete(superadminEndpoint("templates", template.id));
        toast.success("Đã xóa mẫu giao diện.");
      } else {
        await api.post(`${superadminEndpoint("templates", template.id)}/${kind}`);
        toast.success(
          kind === "publish"
            ? "Đã xuất bản mẫu."
            : kind === "hide"
              ? "Đã ẩn mẫu (trang đang chạy không bị ảnh hưởng)."
              : "Đã đặt mẫu mặc định cho cửa hàng mới.",
        );
      }
      onDone();
    } catch (caught: unknown) {
      const fieldErrors = getApiFieldErrors(caught);
      const message =
        firstFieldError(fieldErrors, "template") ||
        firstFieldError(fieldErrors, "data") ||
        describeMutationError(caught, "Thao tác mẫu thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={ACTION_TITLES[kind]}
      description={`Mẫu: ${template.name || template.id}`}
      confirmLabel={ACTION_CONFIRMS[kind]}
      tone={kind === "hide" || kind === "delete" ? "danger" : "primary"}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void submitAction()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        {kind === "hide"
          ? "Mẫu sẽ không còn dùng cho cửa hàng mới; các trang đã xuất bản vẫn hoạt động bình thường."
          : kind === "set-default"
            ? "Chỉ mẫu đã xuất bản mới đặt được làm mặc định; cửa hàng mới sẽ nhận mẫu này."
            : kind === "delete"
              ? "Mẫu sẽ bị xóa khỏi thư viện; không xóa nội dung đã áp dụng cho cửa hàng."
              : "Mẫu sẽ khả dụng theo quyền gói và cửa hàng."}
      </p>
    </ConfirmDialog>
  );
}
