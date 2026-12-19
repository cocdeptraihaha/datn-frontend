"use client";

import { Loader2, MapPin } from "lucide-react";
import type { Location } from "./types";

export default function LocationsTable({
  locations,
  loading,
  isError,
  isPending,
}: {
  locations: Location[];
  loading: boolean;
  isError: boolean;
  isPending: (id: number) => boolean;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--app-border)] bg-[var(--app-muted)]">
              <th className="p-4 font-semibold text-[var(--app-muted-foreground)]">
                Mã
              </th>
              <th className="p-4 font-semibold text-[var(--app-muted-foreground)]">
                Tên
              </th>
              <th className="p-4 font-semibold text-[var(--app-muted-foreground)]">
                Trạng thái
              </th>
              <th className="p-4 font-semibold text-[var(--app-muted-foreground)]">
                Ngày tạo
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--app-border)]">
            {loading && locations.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="p-8 text-center text-[var(--app-muted-foreground)]"
                >
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td
                  colSpan={4}
                  className="p-8 text-center text-[var(--app-danger)]"
                >
                  Không thể tải danh sách kho hàng
                </td>
              </tr>
            ) : locations.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="p-8 text-center text-[var(--app-muted-foreground)]"
                >
                  <div className="flex flex-col items-center justify-center">
                    <MapPin className="mb-2 h-12 w-12 text-[var(--app-muted-foreground)]" />
                    <p>Chưa có kho hàng nào.</p>
                  </div>
                </td>
              </tr>
            ) : (
              locations.map((location) => (
                <tr
                  key={location.id}
                  aria-busy={isPending(location.id)}
                  className="transition-colors hover:bg-[var(--app-muted)]"
                >
                  <td className="p-4 font-medium text-[var(--app-card-foreground)]">
                    {location.code}
                  </td>
                  <td className="p-4 text-[var(--app-card-foreground)]">
                    {location.name}
                  </td>
                  <td className="p-4">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        location.is_active !== false
                          ? "bg-[var(--app-accent)] text-[var(--app-accent-foreground)]"
                          : "bg-[var(--app-danger-bg)] text-[var(--app-danger)]"
                      }`}
                    >
                      {location.is_active !== false ? "Hoạt động" : "Ngừng"}
                    </span>
                  </td>
                  <td className="p-4 text-[var(--app-muted-foreground)]">
                    {location.created_at
                      ? new Date(location.created_at).toLocaleDateString("vi-VN")
                      : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
