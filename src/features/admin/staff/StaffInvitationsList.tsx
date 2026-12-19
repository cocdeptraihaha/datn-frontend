"use client";

import { groupLabel, groupsForPermissions } from "@/lib/staffPermissions";
import { formatDate, statusLabel, type StaffInvitation } from "./types";

export default function StaffInvitationsList({
  invitations,
  busyInvitation,
  isInvitationPending,
  onResend,
  onRevoke,
}: {
  invitations: StaffInvitation[];
  busyInvitation: number | null;
  isInvitationPending: (id: number) => boolean;
  onResend: (invitation: StaffInvitation) => void;
  onRevoke: (invitation: StaffInvitation) => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border bg-[var(--app-card)]">
      <div className="border-b px-5 py-4 font-medium text-[var(--app-card-foreground)]">
        Lời mời đang chờ
      </div>
      {invitations.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-[var(--app-muted-foreground)]">
          Không có lời mời đang chờ.
        </p>
      ) : (
        <ul className="divide-y">
          {invitations.map((invitation) => {
            const sentAt = formatDate(invitation.last_sent_at);
            const groups =
              invitation.groups ??
              groupsForPermissions(invitation.permissions);
            const busy =
              busyInvitation === invitation.id ||
              isInvitationPending(invitation.id);

            return (
              <li
                key={invitation.id}
                aria-busy={busy}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <p className="font-medium text-[var(--app-card-foreground)]">
                    {invitation.email}
                  </p>
                  <p className="text-sm text-[var(--app-muted-foreground)]">
                    {invitation.name}
                  </p>
                  <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                    {groups.length > 0
                      ? groups.map(groupLabel).join(", ")
                      : "Chưa gán quyền"}
                  </p>
                  <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                    {isInvitationPending(invitation.id)
                      ? "Đang gửi..."
                      : sentAt
                        ? `Đã gửi lúc ${sentAt}`
                        : "Chưa gửi được email"}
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
                    onClick={() => onResend(invitation)}
                    disabled={busy}
                    className="text-sm text-[var(--app-accent-foreground)] hover:text-[var(--app-accent-foreground)] disabled:opacity-50"
                  >
                    Gửi lại
                  </button>
                  <button
                    onClick={() => onRevoke(invitation)}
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
  );
}
