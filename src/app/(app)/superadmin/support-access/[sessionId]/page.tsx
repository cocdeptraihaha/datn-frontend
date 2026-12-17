"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Clock,
  Eye,
  LifeBuoy,
  LogOut,
  Package,
  RefreshCw,
  Receipt,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { getApiErrorMessage, getApiStatus } from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ConfirmDialog,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Notice,
  PageHeader,
  Panel,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

type SupportWorkspace = {
  tenant?: {
    id?: string | null;
    store_name?: string | null;
    status?: string | null;
  } | null;
  products?: Array<{ id?: number | string | null; name?: string | null }> | null;
  orders?: Array<{ id?: number | string | null; status?: string | null }> | null;
  expires_at?: string | null;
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

const errorCode = (error: unknown): string | null => {
  const data = (error as { response?: { data?: { code?: unknown } } } | null)?.response?.data;
  return typeof data?.code === "string" ? data.code : null;
};

export default function SuperAdminSupportWorkspacePage() {
  const params = useParams<{ sessionId?: string | string[] }>();
  const sessionParam = params?.sessionId;
  const sessionId = Array.isArray(sessionParam) ? sessionParam[0] : sessionParam || "";
  const router = useRouter();
  const queryClient = useQueryClient();
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.supportAccessView);

  const [now, setNow] = useState(() => Date.now());
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endBusy, setEndBusy] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(interval);
  }, []);

  const workspaceQuery = useQuery({
    queryKey: ["superadmin", "support-access", "workspace", sessionId],
    queryFn: async () =>
      unwrapData<SupportWorkspace | null>(
        (
          await api.get(`${superadminEndpoint("support-access", sessionId)}/workspace`)
        ).data,
      ) ?? null,
    enabled: canView && Boolean(sessionId) && !ended,
    retry: false,
  });

  const workspace = workspaceQuery.data ?? null;
  const expiresAt = workspace?.expires_at ?? null;
  const expiredLocally = useMemo(() => {
    if (!expiresAt) return false;
    const time = new Date(expiresAt).getTime();
    return Number.isFinite(time) && time <= now;
  }, [expiresAt, now]);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Không gian hỗ trợ" />
        <AccessDeniedBlock message="Bạn không có quyền mở không gian hỗ trợ (support.access)." />
      </div>
    );
  }

  if (!sessionId) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Không gian hỗ trợ" />
        <EmptyBlock>Thiếu mã phiên hỗ trợ.</EmptyBlock>
      </div>
    );
  }

  const finishEnd = async () => {
    if (endBusy) return;
    setEndBusy(true);
    setEndError(null);
    try {
      await api.post(`${superadminEndpoint("support-access", sessionId)}/end`);
      toast.success("Đã kết thúc phiên truy cập hỗ trợ.");
      setEnded(true);
      setConfirmEnd(false);
      queryClient.removeQueries({
        queryKey: ["superadmin", "support-access", "workspace", sessionId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["superadmin", "support-access"],
        predicate: (query) => query.queryKey[2] !== "workspace",
      });
      access.refresh();
      router.replace("/superadmin/support-access");
    } catch (error: unknown) {
      const message = getApiErrorMessage(error, "Không thể kết thúc phiên hỗ trợ.");
      setEndError(message);
      toast.error(message);
    } finally {
      setEndBusy(false);
    }
  };

  const status = getApiStatus(workspaceQuery.error);
  const code = errorCode(workspaceQuery.error);
  const isExpiredError = status === 403 && code === "support_access_expired";
  const isForbiddenError = status === 403 && code !== "support_access_expired";

  const headerActions = (
    <>
      <button
        type="button"
        onClick={() => void workspaceQuery.refetch()}
        disabled={workspaceQuery.isFetching || expiredLocally}
        className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
      >
        <RefreshCw
          className={cn("h-4 w-4", workspaceQuery.isFetching && "motion-safe:animate-spin")}
          aria-hidden="true"
        />
        Làm mới dữ liệu
      </button>
      <button
        type="button"
        onClick={() => {
          setEndError(null);
          setConfirmEnd(true);
        }}
        className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Thoát hỗ trợ
      </button>
    </>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Truy cập hỗ trợ"
        title="Không gian hỗ trợ chỉ đọc"
        description="Dữ liệu phạm vi một cửa hàng được tải ngay trên origin nền tảng bằng token nền tảng. Mã phiên không được truyền sang Merchant Admin hoặc origin khác."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {headerActions}
            <Link
              href="/superadmin/support-access"
              className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Danh sách phiên
            </Link>
          </div>
        }
      />

      {workspaceQuery.isLoading ? (
        <LoadingBlock label="Đang tải không gian hỗ trợ…" />
      ) : workspaceQuery.isError ? (
        isExpiredError ? (
          <Notice tone="warning" title="Phiên hỗ trợ đã hết hạn hoặc đã kết thúc">
            {getApiErrorMessage(workspaceQuery.error, "Phiên hỗ trợ không còn hoạt động.")} Không gian hỗ trợ đã khóa; hãy quay lại danh sách để bắt đầu phiên mới.
          </Notice>
        ) : isForbiddenError ? (
          <Notice tone="danger" title="Không thể mở phiên hỗ trợ này">
            {getApiErrorMessage(workspaceQuery.error, "Bạn không có quyền mở phiên hỗ trợ này.")}
          </Notice>
        ) : (
          <ErrorBlock
            error={workspaceQuery.error}
            title="Không tải được không gian hỗ trợ"
            onRetry={() => void workspaceQuery.refetch()}
            retrying={workspaceQuery.isFetching}
          />
        )
      ) : expiredLocally ? (
        <Notice tone="warning" title="Phiên hỗ trợ đã hết hạn">
          Phiên #{sessionId} hết hạn lúc {dateTime(expiresAt)}. Dữ liệu phạm vi cửa hàng đã được ẩn; hãy quay lại danh sách để bắt đầu phiên mới.
        </Notice>
      ) : !workspace ? (
        <EmptyBlock>Không có dữ liệu không gian hỗ trợ.</EmptyBlock>
      ) : (
        <>
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          >
            <div className="flex min-w-0 items-start gap-2">
              <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <p className="font-semibold">
                  Phiên #{sessionId} · Chỉ đọc dữ liệu phạm vi cửa hàng
                </p>
                <p className="flex flex-wrap items-center gap-1 text-xs text-amber-900">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Hết hạn: <span className="font-medium">{dateTime(expiresAt)}</span>
                  <span>· Chỉ đọc</span>
                </p>
                <p className="text-xs text-amber-900">
                  Không gửi mã phiên sang Merchant Admin hoặc origin khác; mọi truy cập được kiểm tra quyền chủ phiên và ghi audit.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-950">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Chỉ đọc
            </span>
          </div>

          <Panel title="Cửa hàng trong phạm vi hỗ trợ">
            {workspace.tenant ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className={cn("text-xs", SA_MUTED)}>Cửa hàng</dt>
                  <dd className="mt-0.5 flex items-center gap-2 font-semibold">
                    <Store className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />
                    {workspace.tenant.store_name?.trim() || workspace.tenant.id || "—"}
                  </dd>
                </div>
                <div>
                  <dt className={cn("text-xs", SA_MUTED)}>Mã cửa hàng</dt>
                  <dd className="mt-0.5 break-all font-mono text-xs">
                    {workspace.tenant.id || "—"}
                  </dd>
                </div>
                <div>
                  <dt className={cn("text-xs", SA_MUTED)}>Trạng thái cửa hàng</dt>
                  <dd className="mt-0.5">
                    {workspace.tenant.status ? (
                      <StatusBadge status={workspace.tenant.status} />
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <EmptyBlock>Không tìm thấy thông tin cửa hàng.</EmptyBlock>
            )}
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title="Sản phẩm"
              description="Mẫu tối đa 10 sản phẩm đầu tiên do backend phạm vi hóa."
            >
              {(workspace.products ?? []).length === 0 ? (
                <EmptyBlock>
                  <Package className="h-7 w-7 text-[var(--sa-muted)]" aria-hidden="true" />
                  <p>Cửa hàng chưa có sản phẩm.</p>
                </EmptyBlock>
              ) : (
                <ul className="divide-y divide-[var(--sa-border)] text-sm">
                  {(workspace.products ?? []).map((product) => (
                    <li
                      key={String(product.id ?? product.name ?? "")}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <span className="min-w-0 truncate font-medium">
                        {product.name?.trim() || "Sản phẩm chưa đặt tên"}
                      </span>
                      <span className={cn("shrink-0 font-mono text-xs", SA_MUTED)}>
                        #{product.id ?? "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Đơn hàng"
              description="Mẫu tối đa 10 đơn hàng mới nhất do backend phạm vi hóa."
            >
              {(workspace.orders ?? []).length === 0 ? (
                <EmptyBlock>
                  <Receipt className="h-7 w-7 text-[var(--sa-muted)]" aria-hidden="true" />
                  <p>Cửa hàng chưa có đơn hàng.</p>
                </EmptyBlock>
              ) : (
                <ul className="divide-y divide-[var(--sa-border)] text-sm">
                  {(workspace.orders ?? []).map((order) => (
                    <li
                      key={String(order.id ?? "")}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <span className="font-mono text-xs">#{order.id ?? "—"}</span>
                      <StatusBadge status={order.status || "pending"} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}

      {confirmEnd ? (
        <ConfirmDialog
          title="Thoát phiên hỗ trợ"
          description={`Phiên #${sessionId}${workspace?.tenant?.store_name ? ` · ${workspace.tenant.store_name}` : ""}`}
          confirmLabel="Kết thúc phiên"
          tone="danger"
          busy={endBusy}
          error={endError}
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => void finishEnd()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            Sau khi kết thúc, API không gian hỗ trợ sẽ từ chối truy cập dữ liệu phạm vi cửa hàng ngay cả khi phiên chưa hết hạn.
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
