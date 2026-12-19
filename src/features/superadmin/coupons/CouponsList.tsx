"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  PageHeader,
  Panel,
  ResourceTable,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
  StatusBadge,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { couponDateTime, couponStatus, type CouponItem } from "./types";
import CouponFormDialog from "./CouponFormDialog";
import CouponDeleteDialog from "./CouponDeleteDialog";

export default function CouponsList() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.couponsView);
  const canManage = access.can(PERMISSIONS.couponsManage);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const list = useSuperAdminList<CouponItem>("coupons", undefined, canView);
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return list.rows.filter((coupon) => {
      if (query && !(coupon.code || "").toLowerCase().includes(query)) return false;
      if (statusFilter && couponStatus(coupon) !== statusFilter) return false;
      return true;
    });
  }, [list.rows, search, statusFilter]);

  const [formTarget, setFormTarget] = useState<{ coupon: CouponItem | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CouponItem | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Gói cước & thanh toán" title="Mã giảm giá" />
        <AccessDeniedBlock message="Bạn không có quyền xem mã giảm giá (coupons.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<CouponItem>[] = [
    {
      key: "code",
      header: "Mã",
      render: (coupon) => (
        <div>
          <p className="font-mono font-semibold">{coupon.code || "—"}</p>
          {coupon.starts_at ? (
            <p className={cn("text-xs", SA_MUTED)}>Từ: {couponDateTime(coupon.starts_at)}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "discount",
      header: "Giá trị giảm",
      render: (coupon) =>
        coupon.discount_type === "fixed"
          ? `${Number(coupon.value ?? 0).toLocaleString("vi-VN")} đ`
          : `${Number(coupon.value ?? 0)}%`,
    },
    {
      key: "uses",
      header: "Lượt dùng",
      render: (coupon) => (
        <span className="tabular-nums">
          {coupon.redeemed_count ?? 0}
          {coupon.max_redemptions ? ` / ${coupon.max_redemptions}` : " / không giới hạn"}
        </span>
      ),
    },
    {
      key: "expires",
      header: "Hết hạn",
      className: "whitespace-nowrap",
      render: (coupon) => <span className={cn("text-xs", SA_MUTED)}>{couponDateTime(coupon.expires_at)}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (coupon) => <StatusBadge status={couponStatus(coupon)} />,
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (coupon) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setFormTarget({ coupon })}
            aria-label={`Chỉnh sửa mã ${coupon.code || coupon.id}`}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Sửa
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(coupon)}
            aria-label={`Xóa mã ${coupon.code || coupon.id}`}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Xóa
          </button>
        </div>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Gói cước & thanh toán"
        title="Mã giảm giá đăng ký dịch vụ"
        description="Quản lý mã giảm giá cho phí SaaS: thời hạn, giới hạn lượt dùng và trạng thái."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={() => setFormTarget({ coupon: null })} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo mã giảm giá
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      <Panel title="Bộ lọc mã giảm giá">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="coupon-search" className={SA_LABEL}>Tìm kiếm</label>
            <input
              id="coupon-search"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              placeholder="Mã hoặc mô tả…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="coupon-status" className={SA_LABEL}>Trạng thái</label>
            <select
              id="coupon-status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="active">Đang hoạt động</option>
              <option value="disabled">Đã tắt</option>
              <option value="expired">Hết hạn</option>
            </select>
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách mã giảm giá"
        rows={rows}
        columns={columns}
        rowKey={(coupon) => coupon.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="mã"
        emptyMessage="Chưa có mã giảm giá nào."
        minWidth={860}
      />

      {formTarget ? (
        <CouponFormDialog
          key={formTarget.coupon ? `edit-${formTarget.coupon.id}` : "create"}
          coupon={formTarget.coupon}
          onClose={() => setFormTarget(null)}
          onDone={() => {
            setFormTarget(null);
            void list.refetch();
          }}
        />
      ) : null}

      {deleteTarget ? (
        <CouponDeleteDialog
          key={`delete-${deleteTarget.id}`}
          coupon={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDone={() => {
            setDeleteTarget(null);
            void list.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
