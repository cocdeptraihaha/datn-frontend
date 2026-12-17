"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError, useSuperAdminList } from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ConfirmDialog,
  Notice,
  PageHeader,
  Panel,
  ResourceTable,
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

type ComponentItem = {
  id: string | number;
  key?: string | null;
  name?: string | null;
  category?: string | null;
  description?: string | null;
  is_enabled?: boolean | null;
  is_premium?: boolean | null;
  required_plan_id?: number | null;
  updated_at?: string | null;
};

const dateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const isEnabled = (component: ComponentItem): boolean => Boolean(component.is_enabled);

export default function SuperAdminComponentsPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.componentsView);
  const canManage = access.can(PERMISSIONS.componentsManage);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [availability, setAvailability] = useState("");

  const list = useSuperAdminList<ComponentItem>("components", undefined, canView);
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return list.rows.filter((component) => {
      if (query) {
        const haystack = `${component.name || ""} ${component.key || ""} ${component.description || ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (categoryFilter.trim() && (component.category || "").toLowerCase() !== categoryFilter.trim().toLowerCase()) {
        return false;
      }
      if (availability === "true" && !isEnabled(component)) return false;
      if (availability === "false" && isEnabled(component)) return false;
      return true;
    });
  }, [list.rows, search, categoryFilter, availability]);

  const [toggleTarget, setToggleTarget] = useState<ComponentItem | null>(null);
  const [toggleBusy, setToggleBusy] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Website Builder" title="Thành phần Puck" />
        <AccessDeniedBlock message="Bạn không có quyền xem thành phần Puck (templates.view)." />
      </div>
    );
  }

  const confirmToggle = async () => {
    if (!toggleTarget || toggleBusy) return;
    const next = !isEnabled(toggleTarget);
    setToggleBusy(true);
    setToggleError(null);
    try {
      await api.put(superadminEndpoint("components", toggleTarget.id), { is_enabled: next });
      toast.success(next ? "Đã bật quyền sử dụng thành phần." : "Đã tắt quyền sử dụng thành phần.");
      setToggleTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Cập nhật quyền thành phần thất bại.");
      setToggleError(message);
      toast.error(message);
    } finally {
      setToggleBusy(false);
    }
  };

  const columns: ResourceColumn<ComponentItem>[] = [
    {
      key: "component",
      header: "Thành phần",
      render: (component) => (
        <div>
          <p className="font-semibold">{component.name?.trim() || component.key || `#${component.id}`}</p>
          <p className={cn("text-xs font-mono", SA_MUTED)}>{component.key || "—"}</p>
          {component.description ? <p className={cn("mt-0.5 text-xs", SA_MUTED)}>{component.description}</p> : null}
        </div>
      ),
    },
    {
      key: "category",
      header: "Danh mục",
      render: (component) => <span className="text-xs">{component.category || "—"}</span>,
    },
    {
      key: "gói",
      header: "Quyền theo gói",
      render: (component) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs">
            {component.required_plan_id ? `Gói #${component.required_plan_id}` : "Mọi gói"}
          </span>
          {component.is_premium ? <StatusBadge status="pending" label="Premium" /> : null}
        </div>
      ),
    },
    {
      key: "availability",
      header: "Khả dụng",
      render: (component) => (
        <StatusBadge
          status={isEnabled(component) ? "published" : "hidden"}
          label={isEnabled(component) ? "Đang bật" : "Đang tắt"}
        />
      ),
    },
    {
      key: "updated",
      header: "Cập nhật",
      className: "whitespace-nowrap",
      render: (component) => <span className={cn("text-xs", SA_MUTED)}>{dateTime(component.updated_at)}</span>,
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (component) => (
        <button
          type="button"
          onClick={() => {
            setToggleError(null);
            setToggleTarget(component);
          }}
          className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
        >
          {isEnabled(component) ? "Tắt quyền" : "Bật quyền"}
        </button>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Website Builder"
        title="Component Registry & quyền sử dụng Puck"
        description="Danh mục component hiện có, quyền theo gói và cửa hàng. Tắt quyền hoặc premium trái quyền bị chặn ngay tại API lưu/publish trang; component React mới do developer viết."
        actions={
          <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
            Làm mới
          </button>
        }
      />

      <Notice tone="muted">
        Component premium cần gói/flag phù hợp (ví dụ `premium_components` hoặc `component:key`); hạ gói hoặc tắt quyền không xóa nội dung trang đã xuất bản.
      </Notice>

      <Panel title="Bộ lọc thành phần">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label htmlFor="component-search" className={SA_LABEL}>Tìm kiếm</label>
            <input
              id="component-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tên, key, mô tả…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="component-category" className={SA_LABEL}>Danh mục</label>
            <input
              id="component-category"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              placeholder="puck, hero…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="component-availability" className={SA_LABEL}>Khả dụng</label>
            <select
              id="component-availability"
              value={availability}
              onChange={(event) => setAvailability(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="true">Đang bật</option>
              <option value="false">Đang tắt</option>
            </select>
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách thành phần Puck"
        rows={rows}
        columns={columns}
        rowKey={(component) => component.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="thành phần"
        emptyMessage="Chưa có thành phần Puck nào."
        minWidth={980}
      />

      {toggleTarget ? (
        <ConfirmDialog
          title={isEnabled(toggleTarget) ? "Tắt quyền sử dụng thành phần" : "Bật quyền sử dụng thành phần"}
          description={`Thành phần: ${toggleTarget.name || toggleTarget.key || toggleTarget.id}`}
          confirmLabel={isEnabled(toggleTarget) ? "Tắt quyền" : "Bật quyền"}
          tone={isEnabled(toggleTarget) ? "danger" : "primary"}
          busy={toggleBusy}
          error={toggleError}
          onCancel={() => setToggleTarget(null)}
          onConfirm={() => void confirmToggle()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            {isEnabled(toggleTarget)
              ? "Thành phần sẽ bị chặn lưu/publish cho cửa hàng sử dụng nó; trang đã xuất bản vẫn được giữ."
              : "Thành phần sẽ khả dụng theo quyền gói/cửa hàng tương ứng."}
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
