"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  groupFieldPaths,
  mapMerchantApiErrors,
  staffInviteSchema,
  staffPermissionSchema,
  type StaffInviteFormValues,
  type StaffPermissionFormValues,
} from "@/lib/merchant-form-schema";
import api from "@/lib/api";
import { unwrapEntity, unwrapMessage } from "@/lib/apiEnvelope";
import { insertAdminRow, removeAdminRow, temporaryAdminId, updateAdminRow, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { useAdminInvalidate, useAdminListQuery } from "@/lib/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import {
  STAFF_PERMISSION_GROUPS,
  groupLabel,
  groupsForPermissions,
  type StaffGroupKey,
} from "@/lib/staffPermissions";

type StaffMember = {
  id: number;
  role: "owner" | "admin" | "staff";
  user: { id: number; name: string; email: string };
  permissions: string[] | null;
  groups: StaffGroupKey[] | null;
};

type StaffInvitation = {
  id: number;
  email: string;
  name: string;
  status: "pending" | "expired" | "accepted" | "revoked";
  groups: StaffGroupKey[] | null;
  permissions: string[] | null;
  expires_at: string | null;
  last_sent_at: string | null;
};

const errorMessage = (error: unknown, fallback: string) => {
  const data = (
    error as {
      response?: { status?: number; data?: { message?: string; errors?: Record<string, string[]> } };
    }
  ).response?.data;

  if (data?.errors) {
    return Object.values(data.errors).flat()[0] ?? fallback;
  }

  return data?.message ?? fallback;
};

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString("vi-VN") : null;

function GroupPicker({
  selected,
  onToggle,
  disabled = false,
}: {
  selected: StaffGroupKey[];
  onToggle: (key: StaffGroupKey) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {STAFF_PERMISSION_GROUPS.map((group) => {
        const checked = selected.includes(group.key);

        return (
          <label
            key={group.key}
            className={`cursor-pointer rounded-xl border p-4 transition-colors ${
              checked ? "border-[var(--app-focus)] bg-[var(--app-accent)]" : "border-[var(--app-border)] bg-[var(--app-card)]"
            } ${disabled ? "opacity-60" : ""}`}
          >
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                aria-label={group.label}
                checked={checked}
                disabled={disabled}
                onChange={() => onToggle(group.key)}
                className="mt-1"
              />
              <div>
                <p className="text-sm font-semibold text-[var(--app-card-foreground)]">{group.label}</p>
                <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">{group.summary}</p>
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-[var(--app-muted-foreground)]">
                  {group.actions.map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
              </div>
            </div>
          </label>
        );
      })}
    </div>
  );
}

const statusLabel: Record<StaffInvitation["status"], string> = {
  pending: "Đang chờ",
  expired: "Hết hạn",
  accepted: "Đã chấp nhận",
  revoked: "Đã thu hồi",
};

export default function StaffPage() {
  const { can, loading: accessLoading } = useAdminAccess();
  const canManage = !accessLoading && can("staff.manage");

  const [submitting, setSubmitting] = useState(false);
  const {
    register: registerInvite,
    handleSubmit: submitInvite,
    reset: resetInvite,
    setValue: setInviteValue,
    setError: setInviteError,
    setFocus: focusInvite,
    control: inviteControl,
    formState: { errors: inviteErrors },
  } = useForm<StaffInviteFormValues>({
    resolver: zodResolver(staffInviteSchema),
    defaultValues: { name: "", email: "", groups: [] },
    mode: "onTouched",
  });
  const inviteGroups = useWatch({ control: inviteControl, name: "groups" }) ?? [];

  const [editingId, setEditingId] = useState<number | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [busyInvitation, setBusyInvitation] = useState<number | null>(null);
  const {
    handleSubmit: submitPermission,
    reset: resetPermission,
    setValue: setPermissionValue,
    setError: setPermissionError,
    setFocus: focusPermission,
    control: permissionControl,
    formState: { errors: permissionErrors },
  } = useForm<StaffPermissionFormValues>({
    resolver: zodResolver(staffPermissionSchema),
    defaultValues: { groups: [] },
    mode: "onTouched",
  });
  const permissionGroups =
    useWatch({ control: permissionControl, name: "groups" }) ?? [];

  const staffQuery = useAdminListQuery("staff", undefined, canManage);
  const invitationQuery = useAdminListQuery("staff/invitations", undefined, canManage);
  const invalidateAdmin = useAdminInvalidate();

  const mutateStaff = useAdminListMutation<StaffMember>("staff");
  const mutateInvitation = useAdminListMutation<StaffInvitation>("staff/invitations");
  const { rows: staff, isPending: isStaffPending } = useOptimisticAdminRows<StaffMember>("staff", staffQuery.data);
  const { rows: invitations, isPending: isInvitationPending } = useOptimisticAdminRows<StaffInvitation>("staff/invitations", invitationQuery.data);
  const loading = staffQuery.isLoading || invitationQuery.isLoading;

  useEffect(() => {
    if (staffQuery.isError || invitationQuery.isError) {
      toast.error("Không thể tải danh sách nhân viên và lời mời.");
    }
  }, [staffQuery.isError, invitationQuery.isError]);

  const toggleGroup = (current: StaffGroupKey[], key: StaffGroupKey): StaffGroupKey[] =>
    current.includes(key) ? current.filter((item) => item !== key) : [...current, key];

  const sendInvitation = async (values: StaffInviteFormValues) => {
    if (submitting) return;
    const email = values.email.toLowerCase();
    const id = invitations.find((invite) => invite.email.toLowerCase() === email)?.id ?? temporaryAdminId();
    const draft: StaffInvitation = {
      id,
      name: values.name,
      email,
      groups: values.groups,
      status: "pending",
      permissions: null,
      expires_at: null,
      last_sent_at: null,
    };
    const placeInvitation = (invitation: StaffInvitation) => (rows: StaffInvitation[]) =>
      insertAdminRow(invitation)(rows.filter((row) => row.email.toLowerCase() !== email), {});
    setSubmitting(true);

    try {
      const response = await mutateInvitation(id, placeInvitation(draft), () => api.post("/admin/staff/invitations", {
        name: values.name,
        email: values.email,
        groups: values.groups,
      }), (result) => {
        const saved = unwrapEntity<StaffInvitation>(result.data);
        return saved ? placeInvitation(saved) : undefined;
      });
      resetInvite({ name: "", email: "", groups: [] });
      toast.success(unwrapMessage(response.data) ?? "Đã gửi lời mời.");
      invalidateAdmin("staff");
    } catch (error: unknown) {
      console.error("staff invitation failed", error);
      const data = (error as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
      const mapped = mapMerchantApiErrors(
        data?.errors,
        groupFieldPaths(["name", "email"]),
      );
      for (const field of mapped.fields) {
        setInviteError(field.path as keyof StaffInviteFormValues, {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length > 0) {
        focusInvite(mapped.fields[0].path as keyof StaffInviteFormValues);
      }
      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Không thể gửi lời mời."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resendInvitation = async (invitation: StaffInvitation) => {
    setBusyInvitation(invitation.id);

    try {
      const response = await api.post(`/admin/staff/invitations/${invitation.id}/resend`);
      toast.success(unwrapMessage(response.data) ?? "Đã gửi lại lời mời.");
      invalidateAdmin("staff/invitations");
    } catch (error: unknown) {
      console.error("staff invitation resend failed", error);
      toast.error(errorMessage(error, "Không thể gửi lại lời mời."));
    } finally {
      setBusyInvitation(null);
    }
  };

  const revokeInvitation = async (invitation: StaffInvitation) => {
    if (!window.confirm(`Thu hồi lời mời gửi tới ${invitation.email}?`)) return;

    setBusyInvitation(invitation.id);

    try {
      await mutateInvitation(invitation.id, removeAdminRow(invitation.id), () => api.delete(`/admin/staff/invitations/${invitation.id}`));
      toast.success("Đã thu hồi lời mời.");
    } catch (error: unknown) {
      console.error("staff invitation revoke failed", error);
      toast.error(errorMessage(error, "Không thể thu hồi lời mời."));
    } finally {
      setBusyInvitation(null);
    }
  };

  const startEditing = (member: StaffMember) => {
    setEditingId(member.id);
    resetPermission({
      groups: member.groups ?? groupsForPermissions(member.permissions),
    });
  };

  const savePermissions = async (member: StaffMember, groups: StaffGroupKey[]) => {
    if (savingEdit) return;
    setSavingEdit(true);
    const preview = updateAdminRow<StaffMember>(member.id, (row) => ({ ...row, groups }));

    try {
      await mutateStaff(member.id, preview, () => api.put(`/admin/staff/${member.id}`, { groups }), (response) => {
        const saved = unwrapEntity<StaffMember>(response.data);
        return saved ? updateAdminRow(member.id, () => saved) : undefined;
      });
      toast.success("Đã cập nhật quyền nhân viên.");
      setEditingId(null);
    } catch (error: unknown) {
      console.error("staff permission update failed", error);
      const data = (error as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
      const mapped = mapMerchantApiErrors(data?.errors, groupFieldPaths([]));
      for (const field of mapped.fields) {
        setPermissionError(field.path as keyof StaffPermissionFormValues, {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length > 0) {
        focusPermission(mapped.fields[0].path as keyof StaffPermissionFormValues);
      }
      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Không thể cập nhật quyền nhân viên."),
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const removeStaff = async (member: StaffMember) => {
    if (!window.confirm(`Gỡ ${member.user.name} khỏi cửa hàng này?`)) return;

    try {
      await mutateStaff(member.id, removeAdminRow(member.id), () => api.delete(`/admin/staff/${member.id}`));
      toast.success("Đã gỡ thành viên khỏi cửa hàng.");
    } catch (error: unknown) {
      console.error("staff removal failed", error);
      toast.error(errorMessage(error, "Không thể gỡ thành viên."));
    }
  };

  if (accessLoading || (canManage && loading)) {
    return <p className="text-sm text-[var(--app-muted-foreground)]">Đang tải...</p>;
  }

  if (!canManage) {
    return <p className="text-sm text-[var(--app-muted-foreground)]">Bạn không có quyền quản lý nhân viên.</p>;
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">Quản lý nhân viên</h1>
        <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
          Mời nhân viên qua email, giao nhóm quyền cụ thể và quản lý quyền truy cập cửa hàng.
        </p>
      </header>

      <form onSubmit={submitInvite(sendInvitation)} noValidate className="space-y-4 rounded-xl border bg-[var(--app-card)] p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="text-sm font-medium text-[var(--app-card-foreground)]">
            <label htmlFor="staff-name">Họ tên</label>
            <input
              id="staff-name"
              required
              maxLength={255}
              aria-invalid={inviteErrors.name ? true : undefined}
              aria-describedby={inviteErrors.name ? "staff-name-error" : undefined}
              {...registerInvite("name")}
              className="mt-1 w-full rounded-md border px-3 py-2 font-normal"
            />
            <FormFieldError id="staff-name-error" message={inviteErrors.name?.message} />
          </div>
          <div className="text-sm font-medium text-[var(--app-card-foreground)]">
            <label htmlFor="staff-email">Email nhận lời mời</label>
            <input
              id="staff-email"
              required
              type="email"
              aria-invalid={inviteErrors.email ? true : undefined}
              aria-describedby={inviteErrors.email ? "staff-email-error" : undefined}
              {...registerInvite("email")}
              className="mt-1 w-full rounded-md border px-3 py-2 font-normal"
            />
            <FormFieldError id="staff-email-error" message={inviteErrors.email?.message} />
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-[var(--app-card-foreground)]">Nhóm quyền được giao</p>
          <p className="mb-3 mt-0.5 text-xs text-[var(--app-muted-foreground)]">
            Chọn một hoặc nhiều nhóm. Nhân viên chỉ nhận đúng các hành động liệt kê bên dưới.
          </p>
          <GroupPicker
            selected={inviteGroups}
            onToggle={(key) =>
              setInviteValue("groups", toggleGroup(inviteGroups, key), {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
          <FormFieldError id="staff-groups-error" message={inviteErrors.groups?.message} />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-[var(--app-primary)] px-4 py-2 text-sm font-medium text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
        >
          {submitting ? "Đang gửi..." : "Gửi lời mời"}
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border bg-[var(--app-card)]">
        <div className="border-b px-5 py-4 font-medium text-[var(--app-card-foreground)]">Thành viên cửa hàng</div>
        {staff.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-[var(--app-muted-foreground)]">Chưa có thành viên.</p>
        ) : (
          <ul className="divide-y">
            {staff.map((member) => {
              const assignedGroups = member.groups ?? groupsForPermissions(member.permissions);
              const editing = editingId === member.id;

              return (
                <li key={member.id} aria-busy={isStaffPending(member.id)} className="space-y-3 px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[var(--app-card-foreground)]">{member.user.name}</p>
                      <p className="text-sm text-[var(--app-muted-foreground)]">{member.user.email}</p>
                      <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                        {member.role !== "staff"
                          ? "Toàn quyền cửa hàng"
                          : member.permissions === null && !isStaffPending(member.id)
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
                          onClick={() => startEditing(member)}
                          disabled={savingEdit || isStaffPending(member.id)}
                          className="text-sm text-[var(--app-accent-foreground)] hover:text-[var(--app-accent-foreground)]"
                        >
                          Chỉnh sửa quyền
                        </button>
                      )}
                      {member.role !== "owner" && (
                        <button
                          onClick={() => removeStaff(member)}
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
                        onToggle={(key) =>
                          setPermissionValue("groups", toggleGroup(permissionGroups, key), {
                            shouldDirty: true,
                            shouldValidate: true,
                          })
                        }
                        disabled={savingEdit}
                      />
                      <FormFieldError
                        id={`staff-groups-${member.id}-error`}
                        message={permissionErrors.groups?.message}
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void submitPermission((values) =>
                              savePermissions(member, values.groups),
                            )()
                          }
                          disabled={savingEdit}
                          className="rounded-md bg-[var(--app-primary)] px-3 py-1.5 text-sm font-medium text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                        >
                          {savingEdit ? "Đang lưu..." : "Lưu quyền"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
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

      <div className="overflow-hidden rounded-xl border bg-[var(--app-card)]">
        <div className="border-b px-5 py-4 font-medium text-[var(--app-card-foreground)]">Lời mời đang chờ</div>
        {invitations.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-[var(--app-muted-foreground)]">Không có lời mời đang chờ.</p>
        ) : (
          <ul className="divide-y">
            {invitations.map((invitation) => {
              const sentAt = formatDate(invitation.last_sent_at);
              const groups = invitation.groups ?? groupsForPermissions(invitation.permissions);
              const busy = busyInvitation === invitation.id || isInvitationPending(invitation.id);

              return (
                <li key={invitation.id} aria-busy={busy} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="font-medium text-[var(--app-card-foreground)]">{invitation.email}</p>
                    <p className="text-sm text-[var(--app-muted-foreground)]">{invitation.name}</p>
                    <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                      {groups.length > 0 ? groups.map(groupLabel).join(", ") : "Chưa gán quyền"}
                    </p>
                    <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                      {isInvitationPending(invitation.id) ? "Đang gửi..." : sentAt ? `Đã gửi lúc ${sentAt}` : "Chưa gửi được email"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        invitation.status === "expired"
                          ? "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
                          : "bg-[var(--app-info-bg)] text-[var(--app-info)]"
                      }`}
                    >
                      {statusLabel[invitation.status]}
                    </span>
                    <button
                      onClick={() => resendInvitation(invitation)}
                      disabled={busy}
                      className="text-sm text-[var(--app-accent-foreground)] hover:text-[var(--app-accent-foreground)] disabled:opacity-50"
                    >
                      Gửi lại
                    </button>
                    <button
                      onClick={() => revokeInvitation(invitation)}
                      disabled={busy}
                      className="text-sm text-[var(--app-danger)] hover:text-[var(--app-danger)] disabled:opacity-50"
                    >
                      Thu hồi
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
