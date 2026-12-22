"use client";

import { useRef, useState } from "react";
import { Megaphone } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import { DatePicker } from "@/components/ui/date-picker";
import { isValidWallClockDateTime, vnWallClockToUtcIso } from "@/lib/date-utils";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  FieldError,
  Modal,
  Notice,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { EMPTY_ANNOUNCEMENT_FORM, type AnnouncementForm } from "./types";

export default function AnnouncementCreateDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState<AnnouncementForm>(EMPTY_ANNOUNCEMENT_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof AnnouncementForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const scheduledInvalidRef = useRef(false);

  const update = <K extends keyof AnnouncementForm>(key: K, value: AnnouncementForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof AnnouncementForm, string>> = {};
    if (!form.title.trim()) next.title = "Vui lòng nhập tiêu đề thông báo.";
    if (!form.body.trim()) next.body = "Vui lòng nhập nội dung thông báo.";
    if (form.audienceType !== "all") {
      const ids = form.targetIds.split(",").map((item) => item.trim()).filter(Boolean);
      if (ids.length === 0) next.targetIds = "Vui lòng nhập danh sách đối tượng nhận.";
      else if (form.audienceType === "plan" && ids.some((id) => !/^\d+$/.test(id))) {
        next.targetIds = "Mã gói dịch vụ phải là số.";
      }
    }
    if (form.scheduledAt && !isValidWallClockDateTime(form.scheduledAt)) {
      next.scheduledAt = "Ngày giờ không hợp lệ.";
    }
    setErrors(next);
    return !scheduledInvalidRef.current && Object.keys(next).length === 0;
  };

  const submitCreate = async () => {
    if (saving) return;
    if (!validate()) return;
    setSaving(true);
    setApiError(null);
    const ids = form.audienceType === "all" ? undefined : form.targetIds.split(",").map((item) => item.trim()).filter(Boolean);
    try {
      await api.post(superadminEndpoint("announcements"), {
        title: form.title.trim(),
        body: form.body.trim(),
        audience_type: form.audienceType,
        audience_ids: ids,
        channel: form.channel,
        scheduled_at: vnWallClockToUtcIso(form.scheduledAt),
      });
      toast.success(form.scheduledAt ? "Đã tạo thông báo và lên lịch phát." : "Đã lưu thông báo ở trạng thái nháp.");
      onDone();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const mapped: Partial<Record<keyof AnnouncementForm, string>> = {};
      const map: Record<string, keyof AnnouncementForm> = {
        title: "title",
        body: "body",
        audience_type: "audienceType",
        audience_ids: "targetIds",
        channel: "channel",
        scheduled_at: "scheduledAt",
      };
      for (const [apiKey, formKey] of Object.entries(map)) {
        const msg = firstFieldError(fieldErrors, apiKey);
        if (msg && !mapped[formKey]) mapped[formKey] = msg;
      }
      setErrors(mapped);
      const message = describeMutationError(error, "Tạo thông báo thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Tạo thông báo" description="Chọn nhóm nhận theo tất cả cửa hàng, cửa hàng cụ thể hoặc gói dịch vụ." onClose={onClose} wide>
      <div className="space-y-4">
        <div>
          <label htmlFor="announcement-title" className={SA_LABEL}>Tiêu đề *</label>
          <input id="announcement-title" value={form.title} onChange={(event) => update("title", event.target.value)} aria-invalid={errors.title ? true : undefined} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
          <FieldError id="announcement-title-error" message={errors.title} />
        </div>
        <div>
          <label htmlFor="announcement-body" className={SA_LABEL}>Nội dung *</label>
          <textarea id="announcement-body" value={form.body} onChange={(event) => update("body", event.target.value)} rows={4} aria-invalid={errors.body ? true : undefined} className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)} />
          <FieldError id="announcement-body-error" message={errors.body} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="announcement-audience" className={SA_LABEL}>Nhóm nhận</label>
            <select id="announcement-audience" value={form.audienceType} onChange={(event) => update("audienceType", event.target.value)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
              <option value="all">Tất cả cửa hàng</option>
              <option value="plan">Theo gói dịch vụ</option>
              <option value="tenants">Theo cửa hàng</option>
            </select>
          </div>
          <div>
            <label htmlFor="announcement-channel" className={SA_LABEL}>Kênh gửi</label>
            <select id="announcement-channel" value={form.channel} onChange={(event) => update("channel", event.target.value)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
              <option value="in_app">Trong ứng dụng (in_app)</option>
              <option value="email_simulated">Email mô phỏng (email_simulated)</option>
            </select>
            <FieldError id="announcement-channel-error" message={errors.channel} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="announcement-scheduled" className={SA_LABEL}>Lên lịch phát (không bắt buộc)</label>
            <DatePicker
              id="announcement-scheduled"
              mode="datetime"
              tone="superadmin"
              value={form.scheduledAt}
              onChange={(value) => {
                if (errors.scheduledAt) update("scheduledAt", value);
                else setForm((prev) => ({ ...prev, scheduledAt: value }));
              }}
              error={errors.scheduledAt}
              errorId="announcement-scheduled-error"
              onInvalidChange={(invalid) => {
                scheduledInvalidRef.current = invalid;
              }}
              className="mt-1.5"
            />
          </div>
          {form.audienceType !== "all" ? (
            <div>
              <label htmlFor="announcement-targets" className={SA_LABEL}>
                {form.audienceType === "plan" ? "Mã gói (cách nhau dấu phẩy) *" : "Mã cửa hàng (cách nhau dấu phẩy) *"}
              </label>
              <input
                id="announcement-targets"
                value={form.targetIds}
                onChange={(event) => update("targetIds", event.target.value)}
                aria-invalid={errors.targetIds ? true : undefined}
                className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                placeholder={form.audienceType === "plan" ? "1, 2" : "shop-a, shop-b"}
              />
              <FieldError id="announcement-targets-error" message={errors.targetIds} />
            </div>
          ) : null}
        </div>
        {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
          <button type="button" onClick={() => void submitCreate()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
            <Megaphone className="h-4 w-4" aria-hidden="true" />
            {saving ? "Đang lưu…" : form.scheduledAt ? "Lưu và lên lịch" : "Lưu nháp"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
