"use client";

import type { FieldErrors } from "react-hook-form";
import FormFieldError from "@/components/admin/FormFieldError";
import type { StaffPermissionFormValues } from "@/lib/merchant-form-schema";
import { groupLabel, groupsForPermissions, type StaffGroupKey } from "@/lib/staffPermissions";
import GroupPicker from "./GroupPicker";
import type { StaffMember } from "./types";

export default function StaffMembersList({
  staff,
  editingId,
  savingEdit,
  permissionGroups,
  permissionErrors,
  isStaffPending,
  onStartEditing,
  onCancelEditing,
  onTogglePermissionGroup,
  onSavePermissions,
  onRemoveStaff,
}: {
  staff: StaffMember[];
  editingId: number | null;
  savingEdit: boolean;
  permissionGroups: StaffGroupKey[];
  permissionErrors: FieldErrors<StaffPermissionFormValues>;
  isStaffPending: (id: number) => boolean;
  onStartEditing: (member: StaffMember) => void;
  onCancelEditing: () => void;
  onTogglePermissionGroup: (key: StaffGroupKey) => void;
  onSavePermissions: (member: StaffMember) => void;
  onRemoveStaff: (member: StaffMember) => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border bg-[var(--app-card)]">
      <div className="border-b px-5 py-4 font-medium text-[var(--app-card-foreground)]">
        Thành viên cửa hàng
      </div>
      {staff.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-[var(--app-muted-foreground)]">
          Chưa có thành viên.
        </p>
      ) : (
        <ul className="divide-y">
          {staff.map((member) => {
            const assignedGroups =
              member.groups ?? groupsForPermissions(member.permissions);
            const editing = editingId === member.id;

            return (
              <li
                key={member.id}
                aria-busy={isStaffPending(member.id)}
                className="space-y-3 px-5 py-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-[var(--app-card-foreground)]">
                      {member.user.name}
                    </p>
                    <p className="text-sm text-[var(--app-muted-foreground)]">
                      {member.user.email}
                    </p>
                    <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                      {member.role !== "staff"
                        ? "Toàn quyền cửa hàng"
                        : member.permissions === null &&
                            !isStaffPending(member.id)
                          ? "Theo vai trò mặc định (staff)"
                          : assignedGroups.length > 0
                            ? assignedGroups.map(groupLabel).join(", ")
                            : "Chưa được gán quyền"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-[var(--app-muted)] px-3 py-1 text-xs font-medium text-[var(--app-card-foreground)]">
                      {member.role}
                    </span>
                    {member.role === "staff" && !editing && (
                      <button
                        onClick={() => onStartEditing(member)}
                        disabled={savingEdit || isStaffPending(member.id)}
                        className="text-sm text-[var(--app-accent-foreground)] hover:text-[var(--app-accent-foreground)]"
                      >
                        Chỉnh sửa quyền
                      </button>
                    )}
                    {member.role !== "owner" && (
                      <button
                        onClick={() => onRemoveStaff(member)}
                        disabled={isStaffPending(member.id)}
                        className="text-sm text-[var(--app-danger)] hover:text-[var(--app-danger)]"
                      >
                        Gỡ khỏi cửa hàng
                      </button>
                    )}
                  </div>
                </div>

                {member.role === "staff" && editing && (
                  <div className="space-y-3 rounded-lg border border-[var(--app-border)] p-3">
                    <GroupPicker
                      selected={permissionGroups}
                      onToggle={onTogglePermissionGroup}
                      disabled={savingEdit}
                    />
                    <FormFieldError
                      id={`staff-groups-${member.id}-error`}
                      message={permissionErrors.groups?.message}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onSavePermissions(member)}
                        disabled={savingEdit}
                        className="rounded-md bg-[var(--app-primary)] px-3 py-1.5 text-sm font-medium text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                      >
                        {savingEdit ? "Đang lưu..." : "Lưu quyền"}
                      </button>
                      <button
                        type="button"
                        onClick={onCancelEditing}
                        disabled={savingEdit}
                        className="rounded-md border px-3 py-1.5 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
                      >
                        Huỷ
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
