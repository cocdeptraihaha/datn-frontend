"use client";

import type { FormEventHandler } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import FormFieldError from "@/components/admin/FormFieldError";
import type { StaffInviteFormValues } from "@/lib/merchant-form-schema";
import type { StaffGroupKey } from "@/lib/staffPermissions";
import GroupPicker from "./GroupPicker";

export default function StaffInviteForm({
  register,
  errors,
  groups,
  submitting,
  inviteDisabled = false,
  onToggleGroup,
  onSubmit,
}: {
  register: UseFormRegister<StaffInviteFormValues>;
  errors: FieldErrors<StaffInviteFormValues>;
  groups: StaffGroupKey[];
  submitting: boolean;
  inviteDisabled?: boolean;
  onToggleGroup: (key: StaffGroupKey) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-4 rounded-xl border bg-[var(--app-card)] p-5"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="text-sm font-medium text-[var(--app-card-foreground)]">
          <label htmlFor="staff-name">Họ tên</label>
          <input
            id="staff-name"
            required
            maxLength={255}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "staff-name-error" : undefined}
            {...register("name")}
            className="mt-1 w-full rounded-md border px-3 py-2 font-normal"
          />
          <FormFieldError id="staff-name-error" message={errors.name?.message} />
        </div>
        <div className="text-sm font-medium text-[var(--app-card-foreground)]">
          <label htmlFor="staff-email">Email nhận lời mời</label>
          <input
            id="staff-email"
            required
            type="email"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "staff-email-error" : undefined}
            {...register("email")}
            className="mt-1 w-full rounded-md border px-3 py-2 font-normal"
          />
          <FormFieldError id="staff-email-error" message={errors.email?.message} />
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-[var(--app-card-foreground)]">
          Nhóm quyền được giao
        </p>
        <p className="mb-3 mt-0.5 text-xs text-[var(--app-muted-foreground)]">
          Chọn một hoặc nhiều nhóm. Nhân viên chỉ nhận đúng các hành động liệt
          kê bên dưới.
        </p>
        <GroupPicker selected={groups} onToggle={onToggleGroup} />
        <FormFieldError
          id="staff-groups-error"
          message={errors.groups?.message}
        />
      </div>

      <button
        type="submit"
        disabled={submitting || inviteDisabled}
        className="rounded-md bg-[var(--app-primary)] px-4 py-2 text-sm font-medium text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
      >
        {submitting ? "Đang gửi..." : "Gửi lời mời"}
      </button>
    </form>
  );
}
