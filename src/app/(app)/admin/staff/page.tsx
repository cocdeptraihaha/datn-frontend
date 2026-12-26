"use client";

import StaffInvitationsList from "@/features/admin/staff/StaffInvitationsList";
import StaffInviteForm from "@/features/admin/staff/StaffInviteForm";
import StaffMembersList from "@/features/admin/staff/StaffMembersList";
import useStaff from "@/features/admin/staff/useStaff";
import { QuotaNotice } from "@/features/admin/subscription/MerchantEntitlementSummary";

export default function StaffPage() {
  const staff = useStaff();

  if (
    staff.accessLoading ||
    (staff.canManage && staff.loading)
  ) {
    return (
      <p className="text-sm text-[var(--app-muted-foreground)]">
        Đang tải...
      </p>
    );
  }

  if (!staff.canManage) {
    return (
      <p className="text-sm text-[var(--app-muted-foreground)]">
        Bạn không có quyền quản lý nhân viên.
      </p>
    );
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
          Quản lý nhân viên
        </h1>
        <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
          Mời nhân viên qua email, giao nhóm quyền cụ thể và quản lý quyền truy
          cập cửa hàng.
        </p>
      </header>

      <QuotaNotice read={staff.entitlements} resource="staff" gate={staff.inviteGate} />
      <StaffInviteForm
        register={staff.registerInvite}
        errors={staff.inviteErrors}
        groups={staff.inviteGroups}
        submitting={staff.submitting}
        inviteDisabled={staff.inviteGate.blocked}
        onToggleGroup={staff.onToggleInviteGroup}
        onSubmit={staff.onInviteSubmit}
      />

      <StaffMembersList
        staff={staff.staff}
        editingId={staff.editingId}
        savingEdit={staff.savingEdit}
        permissionGroups={staff.permissionGroups}
        permissionErrors={staff.permissionErrors}
        isStaffPending={staff.isStaffPending}
        onStartEditing={staff.startEditing}
        onCancelEditing={staff.cancelEditing}
        onTogglePermissionGroup={staff.onTogglePermissionGroup}
        onSavePermissions={staff.onSavePermissions}
        onRemoveStaff={staff.removeStaff}
      />

      <StaffInvitationsList
        invitations={staff.invitations}
        busyInvitation={staff.busyInvitation}
        isInvitationPending={staff.isInvitationPending}
        onResend={staff.resendInvitation}
        onRevoke={staff.revokeInvitation}
      />
    </section>
  );
}
