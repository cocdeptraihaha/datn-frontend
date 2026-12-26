"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapEntity, unwrapMessage } from "@/lib/apiEnvelope";
import {
  insertAdminRow,
  removeAdminRow,
  temporaryAdminId,
  updateAdminRow,
  useAdminListMutation,
  useOptimisticAdminRows,
} from "@/lib/admin-list-mutations";
import {
  useAdminInvalidate,
  useAdminListQuery,
} from "@/features/admin/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import {
  groupFieldPaths,
  mapMerchantApiErrors,
  staffInviteSchema,
  staffPermissionSchema,
  type StaffInviteFormValues,
  type StaffPermissionFormValues,
} from "@/lib/merchant-form-schema";
import {
  groupsForPermissions,
  type StaffGroupKey,
} from "@/lib/staffPermissions";
import {
  errorMessage,
  type StaffInvitation,
  type StaffMember,
} from "./types";

export default function useStaff() {
  const { can, loading: accessLoading } = useAdminAccess();
  const canManage = !accessLoading && can("staff.manage");
  const entitlements = useMerchantEntitlements(canManage);
  const inviteGate = entitlements.gate("staff", "staff.manage");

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
  const inviteGroups =
    useWatch({ control: inviteControl, name: "groups" }) ?? [];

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
  const invitationQuery = useAdminListQuery(
    "staff/invitations",
    undefined,
    canManage,
  );
  const invalidateAdmin = useAdminInvalidate();

  const mutateStaff = useAdminListMutation<StaffMember>("staff");
  const mutateInvitation = useAdminListMutation<StaffInvitation>(
    "staff/invitations",
  );
  const { rows: staff, isPending: isStaffPending } =
    useOptimisticAdminRows<StaffMember>("staff", staffQuery.data);
  const { rows: invitations, isPending: isInvitationPending } =
    useOptimisticAdminRows<StaffInvitation>(
      "staff/invitations",
      invitationQuery.data,
    );
  const loading = staffQuery.isLoading || invitationQuery.isLoading;

  useEffect(() => {
    if (staffQuery.isError || invitationQuery.isError) {
      toast.error("Không thể tải danh sách nhân viên và lời mời.");
    }
  }, [staffQuery.isError, invitationQuery.isError]);

  const toggleGroup = (
    current: StaffGroupKey[],
    key: StaffGroupKey,
  ): StaffGroupKey[] =>
    current.includes(key)
      ? current.filter((item) => item !== key)
      : [...current, key];

  const sendInvitation = async (values: StaffInviteFormValues) => {
    if (submitting) return;
    if (inviteGate.blocked) { toast.error(inviteGate.reason ?? "Không thể mời nhân viên."); return; }
    const email = values.email.toLowerCase();
    const id =
      invitations.find((invite) => invite.email.toLowerCase() === email)?.id ??
      temporaryAdminId();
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
    const placeInvitation =
      (invitation: StaffInvitation) => (rows: StaffInvitation[]) =>
        insertAdminRow(invitation)(
          rows.filter((row) => row.email.toLowerCase() !== email),
          {},
        );
    setSubmitting(true);

    try {
      const response = await mutateInvitation(
        id,
        placeInvitation(draft),
        () =>
          api.post("/admin/staff/invitations", {
            name: values.name,
            email: values.email,
            groups: values.groups,
          }),
        (result) => {
          const saved = unwrapEntity<StaffInvitation>(result.data);
          return saved ? placeInvitation(saved) : undefined;
        },
      );
      resetInvite({ name: "", email: "", groups: [] });
      toast.success(unwrapMessage(response.data) ?? "Đã gửi lời mời.");
      invalidateAdmin("staff");
    } catch (error: unknown) {
      console.error("staff invitation failed", error);
      const data = (
        error as {
          response?: {
            data?: {
              message?: string;
              errors?: Record<string, string[] | string>;
            };
          };
        }
      ).response?.data;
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
      const response = await api.post(
        `/admin/staff/invitations/${invitation.id}/resend`,
      );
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
    if (!window.confirm(`Thu hồi lời mời gửi tới ${invitation.email}?`))
      return;

    setBusyInvitation(invitation.id);

    try {
      await mutateInvitation(
        invitation.id,
        removeAdminRow(invitation.id),
        () => api.delete(`/admin/staff/invitations/${invitation.id}`),
      );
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

  const savePermissions = async (
    member: StaffMember,
    groups: StaffGroupKey[],
  ) => {
    if (savingEdit) return;
    setSavingEdit(true);
    const preview = updateAdminRow<StaffMember>(member.id, (row) => ({
      ...row,
      groups,
    }));

    try {
      await mutateStaff(
        member.id,
        preview,
        () => api.put(`/admin/staff/${member.id}`, { groups }),
        (response) => {
          const saved = unwrapEntity<StaffMember>(response.data);
          return saved ? updateAdminRow(member.id, () => saved) : undefined;
        },
      );
      toast.success("Đã cập nhật quyền nhân viên.");
      setEditingId(null);
    } catch (error: unknown) {
      console.error("staff permission update failed", error);
      const data = (
        error as {
          response?: {
            data?: {
              message?: string;
              errors?: Record<string, string[] | string>;
            };
          };
        }
      ).response?.data;
      const mapped = mapMerchantApiErrors(data?.errors, groupFieldPaths([]));
      for (const field of mapped.fields) {
        setPermissionError(field.path as keyof StaffPermissionFormValues, {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length > 0) {
        focusPermission(
          mapped.fields[0].path as keyof StaffPermissionFormValues,
        );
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
      await mutateStaff(member.id, removeAdminRow(member.id), () =>
        api.delete(`/admin/staff/${member.id}`),
      );
      toast.success("Đã gỡ thành viên khỏi cửa hàng.");
    } catch (error: unknown) {
      console.error("staff removal failed", error);
      toast.error(errorMessage(error, "Không thể gỡ thành viên."));
    }
  };

  return {
    entitlements, inviteGate,
    accessLoading,
    canManage,
    loading,
    submitting,
    registerInvite,
    inviteErrors,
    inviteGroups,
    onInviteSubmit: submitInvite(sendInvitation),
    onToggleInviteGroup: (key: StaffGroupKey) =>
      setInviteValue("groups", toggleGroup(inviteGroups, key), {
        shouldDirty: true,
        shouldValidate: true,
      }),
    editingId,
    savingEdit,
    busyInvitation,
    permissionGroups,
    permissionErrors,
    staff,
    invitations,
    isStaffPending,
    isInvitationPending,
    resendInvitation,
    revokeInvitation,
    startEditing,
    cancelEditing: () => setEditingId(null),
    onTogglePermissionGroup: (key: StaffGroupKey) =>
      setPermissionValue("groups", toggleGroup(permissionGroups, key), {
        shouldDirty: true,
        shouldValidate: true,
      }),
    onSavePermissions: (member: StaffMember) =>
      void submitPermission((values) =>
        savePermissions(member, values.groups),
      )(),
    removeStaff,
  };
}
