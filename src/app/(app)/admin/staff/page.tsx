"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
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
              checked ? "border-emerald-500 bg-emerald-50/60" : "border-slate-200 bg-white"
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
                <p className="text-sm font-semibold text-slate-900">{group.label}</p>
                <p className="mt-0.5 text-xs text-slate-500">{group.summary}</p>
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-slate-600">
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
  const [form, setForm] = useState<{ name: string; email: string; groups: StaffGroupKey[] }>({
    name: "",
    email: "",
    groups: [],
  });

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editGroups, setEditGroups] = useState<StaffGroupKey[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [busyInvitation, setBusyInvitation] = useState<number | null>(null);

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

  const sendInvitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (form.groups.length === 0) {
      toast.error("Chọn ít nhất một nhóm quyền cho nhân viên.");
      return;
    }

    if (submitting) return;
    const email = form.email.trim().toLowerCase();
    const id = invitations.find((invite) => invite.email.toLowerCase() === email)?.id ?? temporaryAdminId();
    const draft: StaffInvitation = {
      id,
      ...form,
      email,
      status: "pending",
      permissions: null,
      expires_at: null,
      last_sent_at: null,
    };
    const placeInvitation = (invitation: StaffInvitation) => (rows: StaffInvitation[]) =>
      insertAdminRow(invitation)(rows.filter((row) => row.email.toLowerCase() !== email), {});
    setSubmitting(true);

    try {
      const response = await mutateInvitation(id, placeInvitation(draft), () => api.post("/admin/staff/invitations", form), (result) => {
        const saved = unwrapEntity<StaffInvitation>(result.data);
        return saved ? placeInvitation(saved) : undefined;
      });
      setForm({ name: "", email: "", groups: [] });
      toast.success(unwrapMessage(response.data) ?? "Đã gửi lời mời.");
      invalidateAdmin("staff");
    } catch (error: unknown) {
      console.error("staff invitation failed", error);
      toast.error(errorMessage(error, "Không thể gửi lời mời."));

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
    setEditGroups(member.groups ?? groupsForPermissions(member.permissions));
  };

  const savePermissions = async (member: StaffMember) => {
    if (editGroups.length === 0) {
      toast.error("Chọn ít nhất một nhóm quyền.");
      return;
    }

    if (savingEdit) return;
    setSavingEdit(true);
    const preview = updateAdminRow<StaffMember>(member.id, (row) => ({ ...row, groups: editGroups }));

    try {
      await mutateStaff(member.id, preview, () => api.put(`/admin/staff/${member.id}`, { groups: editGroups }), (response) => {
        const saved = unwrapEntity<StaffMember>(response.data);
        return saved ? updateAdminRow(member.id, () => saved) : undefined;
      });
      toast.success("Đã cập nhật quyền nhân viên.");
      setEditingId(null);
    } catch (error: unknown) {
      console.error("staff permission update failed", error);
      toast.error(errorMessage(error, "Không thể cập nhật quyền nhân viên."));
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
    return <p className="text-sm text-slate-500">Đang tải...</p>;
  }

  if (!canManage) {
    return <p className="text-sm text-slate-600">Bạn không có quyền quản lý nhân viên.</p>;
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Quản lý nhân viên</h1>
        <p className="mt-1 text-sm text-slate-500">
          Mời nhân viên qua email, giao nhóm quyền cụ thể và quản lý quyền truy cập cửa hàng.
        </p>
      </header>

      <form onSubmit={sendInvitation} className="space-y-4 rounded-xl border bg-white p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            Họ tên
            <input
              required
              maxLength={255}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-md border px-3 py-2 font-normal"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Email nhận lời mời
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-md border px-3 py-2 font-normal"
            />
          </label>
        </div>

        <div>
          <p className="text-sm font-medium text-slate-700">Nhóm quyền được giao</p>
          <p className="mb-3 mt-0.5 text-xs text-slate-500">
            Chọn một hoặc nhiều nhóm. Nhân viên chỉ nhận đúng các hành động liệt kê bên dưới.
          </p>
          <GroupPicker
            selected={form.groups}
            onToggle={(key) => setForm({ ...form, groups: toggleGroup(form.groups, key) })}
          />
        </div>

        <button
          disabled={submitting || form.groups.length === 0}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {submitting ? "Đang gửi..." : "Gửi lời mời"}
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b px-5 py-4 font-medium text-slate-900">Thành viên cửa hàng</div>
        {staff.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">Chưa có thành viên.</p>
        ) : (
          <ul className="divide-y">
            {staff.map((member) => {
              const assignedGroups = member.groups ?? groupsForPermissions(member.permissions);
              const editing = editingId === member.id;

              return (
                <li key={member.id} aria-busy={isStaffPending(member.id)} className="space-y-3 px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900">{member.user.name}</p>
                      <p className="text-sm text-slate-500">{member.user.email}</p>
                      <p className="mt-1 text-xs text-slate-600">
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
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                        {member.role}
                      </span>
                      {member.role === "staff" && !editing && (
                        <button
                          onClick={() => startEditing(member)}
                          disabled={savingEdit || isStaffPending(member.id)}
                          className="text-sm text-emerald-700 hover:text-emerald-800"
                        >
                          Chỉnh sửa quyền
                        </button>
                      )}
                      {member.role !== "owner" && (
                        <button
                          onClick={() => removeStaff(member)}
                          disabled={isStaffPending(member.id)}
                          className="text-sm text-red-600 hover:text-red-700"
                        >
                          Gỡ khỏi cửa hàng
                        </button>
                      )}
                    </div>
                  </div>

                  {member.role === "staff" && editing && (
                    <div className="space-y-3 rounded-lg border border-slate-200 p-3">
                      <GroupPicker
                        selected={editGroups}
                        onToggle={(key) => setEditGroups(toggleGroup(editGroups, key))}
                        disabled={savingEdit}
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => savePermissions(member)}
                          disabled={savingEdit}
                          className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {savingEdit ? "Đang lưu..." : "Lưu quyền"}
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          disabled={savingEdit}
                          className="rounded-md border px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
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

      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b px-5 py-4 font-medium text-slate-900">Lời mời đang chờ</div>
        {invitations.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">Không có lời mời đang chờ.</p>
        ) : (
          <ul className="divide-y">
            {invitations.map((invitation) => {
              const sentAt = formatDate(invitation.last_sent_at);
              const groups = invitation.groups ?? groupsForPermissions(invitation.permissions);
              const busy = busyInvitation === invitation.id || isInvitationPending(invitation.id);

              return (
                <li key={invitation.id} aria-busy={busy} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="font-medium text-slate-900">{invitation.email}</p>
                    <p className="text-sm text-slate-500">{invitation.name}</p>
                    <p className="mt-1 text-xs text-slate-600">
                      {groups.length > 0 ? groups.map(groupLabel).join(", ") : "Chưa gán quyền"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {isInvitationPending(invitation.id) ? "Đang gửi..." : sentAt ? `Đã gửi lúc ${sentAt}` : "Chưa gửi được email"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        invitation.status === "expired"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {statusLabel[invitation.status]}
                    </span>
                    <button
                      onClick={() => resendInvitation(invitation)}
                      disabled={busy}
                      className="text-sm text-emerald-700 hover:text-emerald-800 disabled:opacity-50"
                    >
                      Gửi lại
                    </button>
                    <button
                      onClick={() => revokeInvitation(invitation)}
                      disabled={busy}
                      className="text-sm text-red-600 hover:text-red-700 disabled:opacity-50"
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
