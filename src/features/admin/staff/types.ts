import type { StaffGroupKey } from "@/lib/staffPermissions";

export type StaffMember = {
  id: number;
  role: "owner" | "admin" | "staff";
  user: { id: number; name: string; email: string };
  permissions: string[] | null;
  groups: StaffGroupKey[] | null;
};

export type StaffInvitation = {
  id: number;
  email: string;
  name: string;
  status: "pending" | "expired" | "accepted" | "revoked";
  groups: StaffGroupKey[] | null;
  permissions: string[] | null;
  expires_at: string | null;
  last_sent_at: string | null;
};

export const errorMessage = (error: unknown, fallback: string) => {
  const data = (
    error as {
      response?: {
        status?: number;
        data?: {
          message?: string;
          errors?: Record<string, string[]>;
        };
      };
    }
  ).response?.data;

  if (data?.errors) {
    return Object.values(data.errors).flat()[0] ?? fallback;
  }

  return data?.message ?? fallback;
};

export const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString("vi-VN") : null;

export const statusLabel: Record<StaffInvitation["status"], string> = {
  pending: "Đang chờ",
  expired: "Hết hạn",
  accepted: "Đã chấp nhận",
  revoked: "Đã thu hồi",
};
