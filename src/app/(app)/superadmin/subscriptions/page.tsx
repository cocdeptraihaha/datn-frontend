'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Loader2, RefreshCw, Store, History } from 'lucide-react';
import api from '@/lib/api';
import { unwrapData } from '@/lib/apiEnvelope';
import { toast } from 'sonner';
import {
  describeMutationError,
  isApiUnavailable,
  useSuperAdminList,
} from '@/lib/superadmin/api';
import { PERMISSIONS, superadminEndpoint } from '@/lib/superadmin/contract';
import { newIdempotencyKey } from '@/lib/superadmin/idempotency';
import { useSuperAdminAccess } from '@/components/superadmin/SuperAdminAccess';
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  ConfirmDialog,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Modal,
  PageHeader,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_MUTED,
  SA_PANEL,
  SA_SELECT,
  SA_TD,
  SA_TH,
  SaPagination,
  StatusBadge,
  TableShell,
} from '@/components/superadmin/ui';
import { cn } from '@/lib/utils';

type FilterValue = 'all' | 'active' | 'expiring' | 'expired';

type SubscriptionRow = {
  id: number;
  status: string;
  starts_at: string | null;
  expires_at: string | null;
  tenant: { id: string; name: string } | null;
  plan: { id: number; name: string } | null;
};

type HistoryEntry = {
  id?: string | number;
  status?: string | null;
  plan?: string | { name?: string | null; price?: string | number | null } | null;
  starts_at?: string | null;
  ends_at?: string | null;
  trial_ends_at?: string | null;
  cancelled_at?: string | null;
};

const PER_PAGE = 15;

const FILTER_OPTIONS: ReadonlyArray<{ value: FilterValue; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Đang hoạt động' },
  { value: 'expiring', label: 'Sắp hết hạn trong 7 ngày' },
  { value: 'expired', label: 'Đã hết hạn' },
];

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function formatDate(value: string | null, fallback: string): string {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return DATE_TIME_FORMATTER.format(date);
}

const statusLabel = (entry: HistoryEntry): string => {
  if (typeof entry.plan === 'string') return entry.plan;
  return entry.plan?.name?.trim() || '—';
};

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái đăng ký' },
  { value: 'active', label: 'Đang hiệu lực' },
  { value: 'trialing', label: 'Dùng thử' },
  { value: 'past_due', label: 'Quá hạn thanh toán' },
  { value: 'cancelled', label: 'Đã hủy' },
  { value: 'suspended', label: 'Tạm ngưng' },
  { value: 'expired', label: 'Đã hết hạn' },
] as const;

type PendingAction =
  | { type: 'renew'; subscription: SubscriptionRow }
  | { type: 'cancel'; subscription: SubscriptionRow }
  | { type: 'expire'; subscription: SubscriptionRow };

function SubscriptionsContent({
  initialFilter,
  initialPlanId,
  initialStatus,
}: {
  initialFilter: FilterValue;
  initialPlanId: string;
  initialStatus: string;
}) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.subscriptionsView);
  const canManage = access.can(PERMISSIONS.subscriptionsManage);

  const [filter, setFilter] = useState<FilterValue>(initialFilter);
  const [page, setPage] = useState(1);
  const [planId, setPlanId] = useState(initialPlanId);
  const [status, setStatus] = useState(initialStatus);

  const plansQuery = useSuperAdminList<{ id: number; name: string }>('plans', { extended: 1 }, canView);

  const [changeTarget, setChangeTarget] = useState<SubscriptionRow | null>(null);
  const [changePlanId, setChangePlanId] = useState('');
  const [changeKey, setChangeKey] = useState('');
  const [changeBusy, setChangeBusy] = useState(false);
  const [changeError, setChangeError] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [historyTarget, setHistoryTarget] = useState<SubscriptionRow | null>(null);

  const activeFilter = filter === 'all' ? undefined : filter;
  const list = useSuperAdminList<SubscriptionRow>(
    'subscriptions',
    {
      page,
      per_page: PER_PAGE,
      ...(activeFilter ? { filter: activeFilter } : {}),
      ...(planId ? { plan_id: planId } : {}),
      ...(status ? { status } : {}),
    },
    canView,
  );
  const rows = list.rows;
  const info = list.pageInfo;

  const historyQuery = useQuery({
    queryKey: ['superadmin', 'tenants', 'subscriptions', String(historyTarget?.tenant?.id ?? ''), String(historyTarget?.id ?? '')],
    queryFn: async () => {
      const tenantId = historyTarget?.tenant?.id;
      if (!tenantId) return [];
      return (
        unwrapData<HistoryEntry[] | null>(
          (await api.get(`${superadminEndpoint('tenants', tenantId)}/subscriptions`)).data,
        ) ?? []
      );
    },
    enabled: Boolean(historyTarget?.tenant?.id),
  });

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Gói cước & thanh toán" title="Đăng ký gói" />
        <AccessDeniedBlock message="Bạn không có quyền xem đăng ký gói (subscriptions.view)." />
      </div>
    );
  }

  const isInitialLoading = list.isLoading && rows.length === 0;
  const emptyMessage =
    filter === 'all' && planId === ''
      ? 'Chưa có đăng ký gói nào.'
      : 'Không có đăng ký nào phù hợp với bộ lọc đã chọn.';

  const handleFilterChange = (next: FilterValue) => {
    setFilter(next);
    setPage(1);
  };

  const openChangePlan = (row: SubscriptionRow) => {
    setChangeTarget(row);
    setChangePlanId(row.plan ? String(row.plan.id) : plansQuery.rows[0]?.id ? String(plansQuery.rows[0].id) : '');
    setChangeKey(newIdempotencyKey('sub'));
    setChangeError(null);
  };

  const submitChangePlan = async () => {
    if (!changeTarget || changeBusy) return;
    if (!changeTarget.tenant?.id) {
      setChangeError('Đăng ký chưa gắn cửa hàng nên không thể đổi gói.');
      return;
    }
    if (!/^[1-9]\d*$/.test(changePlanId)) {
      setChangeError('Vui lòng chọn gói dịch vụ.');
      return;
    }
    setChangeBusy(true);
    setChangeError(null);
    try {
      await api.post(
        `${superadminEndpoint('tenants', changeTarget.tenant.id)}/subscription`,
        { plan_id: Number(changePlanId), status: 'active', idempotency_key: changeKey || undefined },
      );
      toast.success('Đã đổi gói dịch vụ cho cửa hàng.');
      setChangeTarget(null);
      setChangeKey('');
      void list.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, 'Đổi gói thất bại.');
      setChangeError(message);
      toast.error(message);
    } finally {
      setChangeBusy(false);
    }
  };

  const openAction = (type: PendingAction['type'], subscription: SubscriptionRow) => {
    setPendingAction({ type, subscription });
    setActionReason('');
    setActionError(null);
  };

  const submitAction = async () => {
    if (!pendingAction || actionBusy) return;
    if (pendingAction.type === 'cancel' && !actionReason.trim()) {
      setActionError('Vui lòng nhập lý do hủy đăng ký.');
      return;
    }
    setActionBusy(true);
    setActionError(null);
    const { type, subscription } = pendingAction;
    try {
      await api.post(
        `${superadminEndpoint('subscriptions', subscription.id)}/${type}`,
        type === 'renew'
          ? { idempotency_key: newIdempotencyKey('renew') }
          : { reason: actionReason.trim() || undefined },
      );
      toast.success(
        type === 'renew'
          ? 'Đã gia hạn đăng ký.'
          : type === 'cancel'
            ? 'Đã hủy đăng ký.'
            : 'Đã cho hết hạn đăng ký.',
      );
      setPendingAction(null);
      void list.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, 'Thao tác đăng ký thất bại.');
      setActionError(message);
      toast.error(message);
    } finally {
      setActionBusy(false);
    }
  };

  const actionCopy = pendingAction
    ? pendingAction.type === 'renew'
      ? {
          title: 'Gia hạn đăng ký',
          description: 'Gia hạn thêm một chu kỳ tính từ ngày hết hạn hiện tại.',
          confirmLabel: 'Gia hạn',
          tone: 'primary' as const,
          placeholder: 'Ghi chú gia hạn (không bắt buộc)',
          required: false,
        }
      : pendingAction.type === 'cancel'
        ? {
            title: 'Hủy đăng ký gói',
            description: 'Đăng ký sẽ chuyển sang trạng thái đã hủy và không còn hiệu lực.',
            confirmLabel: 'Hủy đăng ký',
            tone: 'danger' as const,
            placeholder: 'Lý do hủy (bắt buộc)',
            required: true,
          }
        : {
            title: 'Cho đăng ký hết hạn',
            description: 'Đăng ký sẽ được đánh dấu hết hạn ngay lập tức.',
            confirmLabel: 'Cho hết hạn',
            tone: 'danger' as const,
            placeholder: 'Lý do (không bắt buộc)',
            required: false,
          }
    : null;

  return (
    <section className="mx-auto w-full max-w-6xl space-y-5">
      <PageHeader
        eyebrow="Gói cước & thanh toán"
        title="Đăng ký gói"
        description="Theo dõi gói dịch vụ, trạng thái và thời hạn của từng cửa hàng. Nâng/hạ gói dùng chung luồng cấp gói của cửa hàng để giữ một gói hiệu lực."
        actions={
          <button
            type="button"
            onClick={() => void list.refetch()}
            disabled={list.isFetching}
            aria-label="Làm mới danh sách đăng ký gói"
            className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
          >
            {list.isFetching ? (
              <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            Làm mới
          </button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-filter" className="text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
            Gói cước
          </label>
          <select
            id="plan-filter"
            value={planId}
            onChange={(event) => {
              setPlanId(event.target.value);
              setPage(1);
            }}
            disabled={plansQuery.isLoading}
            aria-busy={plansQuery.isLoading}
            className={cn(SA_SELECT, 'w-full sm:w-56', SA_FOCUS)}
          >
            <option value="">Tất cả gói</option>
            {plansQuery.rows.map((plan) => (
              <option key={plan.id} value={String(plan.id)}>
                {plan.name}
              </option>
            ))}
          </select>
          {plansQuery.isLoading ? (
            <p className={cn('text-xs', SA_MUTED)}>Đang tải danh sách gói cước…</p>
          ) : plansQuery.isError ? (
            <p role="status" className="text-xs text-[var(--sa-danger)]">Không tải được danh sách gói cước.</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status-filter" className="text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
            Trạng thái đăng ký
          </label>
          <select
            id="status-filter"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className={cn(SA_SELECT, 'w-full sm:w-56', SA_FOCUS)}
          >
            {STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((option) => {
            const isActive = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleFilterChange(option.value)}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm font-medium transition',
                  SA_FOCUS,
                  isActive
                    ? 'border-[var(--sa-accent)] bg-[var(--sa-accent)] text-[var(--sa-on-accent)]'
                    : 'border-[var(--sa-border)] bg-[var(--sa-panel)] text-[var(--sa-text)] hover:bg-[var(--sa-panel-raised)]',
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {list.isError ? (
        <ErrorBlock
          error={list.error}
          title="Không tải được danh sách đăng ký gói"
          onRetry={() => void list.refetch()}
          retrying={list.isFetching}
        />
      ) : (
        <div className={cn(SA_PANEL, 'overflow-hidden')}>
          <TableShell label="Danh sách đăng ký gói">
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead className="bg-[var(--sa-panel-raised)]">
                <tr>
                  <th scope="col" className={SA_TH}>Cửa hàng</th>
                  <th scope="col" className={SA_TH}>Gói</th>
                  <th scope="col" className={SA_TH}>Trạng thái</th>
                  <th scope="col" className={SA_TH}>Bắt đầu</th>
                  <th scope="col" className={SA_TH}>Hết hạn</th>
                  {canManage ? <th scope="col" className={cn(SA_TH, 'text-right')}>Thao tác</th> : null}
                </tr>
              </thead>
              <tbody>
                {isInitialLoading ? (
                  <tr>
                    <td colSpan={canManage ? 6 : 5} className={cn(SA_TD, 'py-10 text-center', SA_MUTED)}>
                      <span role="status" className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                        Đang tải danh sách đăng ký gói…
                      </span>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 6 : 5} className={cn(SA_TD, 'py-10 text-center', SA_MUTED)}>
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id} className="border-b border-[var(--sa-border)] last:border-0">
                      <td className={SA_TD}>
                        {row.tenant ? (
                          <Link
                            href={`/superadmin/tenants/${encodeURIComponent(row.tenant.id)}`}
                            className={cn('inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-[var(--sa-accent)] hover:underline', SA_FOCUS)}
                          >
                            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="break-words">{row.tenant.name || 'Cửa hàng chưa đặt tên'}</span>
                          </Link>
                        ) : (
                          <span className={cn('inline-flex min-h-10 items-center gap-2', SA_MUTED)}>
                            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                            Chưa gắn cửa hàng
                          </span>
                        )}
                        {row.tenant ? (
                          <Link
                            href={`/superadmin/invoices?tenant_id=${encodeURIComponent(row.tenant.id)}`}
                            className={cn('mt-0.5 inline-flex min-h-9 items-center rounded-lg text-xs font-medium text-[var(--sa-accent)] hover:underline', SA_FOCUS)}
                          >
                            Hóa đơn cửa hàng
                          </Link>
                        ) : null}
                      </td>
                      <td className={SA_TD}>{row.plan?.name?.trim() || 'Chưa gán gói'}</td>
                      <td className={SA_TD}><StatusBadge status={row.status} /></td>
                      <td className={cn(SA_TD, 'whitespace-nowrap', SA_MUTED)}>
                        {formatDate(row.starts_at, '—')}
                      </td>
                      <td className={cn(SA_TD, 'whitespace-nowrap', SA_MUTED)}>
                        {formatDate(row.expires_at, 'Không thời hạn')}
                      </td>
                      {canManage ? (
                        <td className={cn(SA_TD, 'text-right')}>
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openChangePlan(row)}
                              className={cn(SA_BTN_SECONDARY, 'min-h-9 px-2.5 text-xs', SA_FOCUS)}
                            >
                              Đổi gói
                            </button>
                            <button
                              type="button"
                              onClick={() => openAction('renew', row)}
                              className={cn(SA_BTN_SECONDARY, 'min-h-9 px-2.5 text-xs', SA_FOCUS)}
                            >
                              Gia hạn
                            </button>
                            <button
                              type="button"
                              onClick={() => openAction('cancel', row)}
                              className={cn(SA_BTN_SECONDARY, 'min-h-9 px-2.5 text-xs', SA_FOCUS)}
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryTarget(row)}
                              aria-label={`Lịch sử đăng ký ${row.id}`}
                              title="Lịch sử đăng ký"
                              className={cn(SA_BTN_SECONDARY, 'min-h-9 px-2.5 text-xs', SA_FOCUS)}
                            >
                              <History className="h-3.5 w-3.5" aria-hidden="true" />
                              Lịch sử
                            </button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableShell>
          {info && rows.length > 0 ? (
            <SaPagination
              page={info.page}
              lastPage={info.lastPage}
              perPage={info.perPage}
              total={info.total}
              itemLabel="đăng ký"
              busy={list.isFetching}
              onPageChange={setPage}
            />
          ) : null}
        </div>
      )}

      {changeTarget ? (
        <Modal
          title="Đổi gói dịch vụ"
          description={`Cửa hàng: ${changeTarget.tenant?.name || 'Chưa gắn cửa hàng'}. Gói active hiện tại sẽ bị thay thế; lịch sử gói cũ được giữ.`}
          onClose={() => setChangeTarget(null)}
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="change-plan-select" className="block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
                Gói mới
              </label>
              <select
                id="change-plan-select"
                value={changePlanId}
                onChange={(event) => setChangePlanId(event.target.value)}
                className={cn(SA_SELECT, 'mt-1.5', SA_FOCUS)}
              >
                <option value="">-- Chọn gói --</option>
                {plansQuery.rows.map((plan) => (
                  <option key={plan.id} value={String(plan.id)}>
                    {plan.name}
                  </option>
                ))}
              </select>
            </div>
            {changeError ? (
              <div role="alert" className="rounded-lg border border-[color:var(--sa-danger)] p-3 text-sm text-[var(--sa-danger)]">
                {changeError}
              </div>
            ) : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setChangeTarget(null)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                Hủy
              </button>
              <button type="button" onClick={() => void submitChangePlan()} disabled={changeBusy} className={cn(SA_BTN, SA_FOCUS)}>
                {changeBusy ? 'Đang lưu…' : 'Xác nhận đổi gói'}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {pendingAction && actionCopy ? (
        <ConfirmDialog
          title={actionCopy.title}
          description={`Đăng ký #${pendingAction.subscription.id} · ${pendingAction.subscription.tenant?.name || 'Chưa gắn cửa hàng'}`}
          confirmLabel={actionCopy.confirmLabel}
          tone={actionCopy.tone}
          busy={actionBusy}
          error={actionError}
          onCancel={() => setPendingAction(null)}
          onConfirm={() => void submitAction()}
        >
          <p className={cn('text-sm', SA_MUTED)}>{actionCopy.description}</p>
          <div>
            <label htmlFor="subscription-action-reason" className="block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
              {actionCopy.required ? 'Lý do (bắt buộc)' : 'Ghi chú (không bắt buộc)'}
            </label>
            <textarea
              id="subscription-action-reason"
              value={actionReason}
              onChange={(event) => setActionReason(event.target.value)}
              rows={3}
              placeholder={actionCopy.placeholder}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-sm text-[var(--sa-text)]"
            />
          </div>
        </ConfirmDialog>
      ) : null}

      {historyTarget ? (
        <Modal
          title={`Lịch sử đăng ký #${historyTarget.id}`}
          description="Các bản ghi thay đổi gói, gia hạn, hủy và hết hạn."
          onClose={() => setHistoryTarget(null)}
          wide
        >
          {historyQuery.isLoading ? (
            <LoadingBlock label="Đang tải lịch sử đăng ký…" />
          ) : !historyTarget?.tenant?.id ? (
            <EmptyBlock>Đăng ký chưa gắn cửa hàng nên không có lịch sử theo cửa hàng.</EmptyBlock>
          ) : historyQuery.isError ? (
            isApiUnavailable(historyQuery.error) ? (
              <ApiUnavailableBlock
                endpoint={`GET /superadmin/tenants/${historyTarget.tenant.id}/subscriptions`}
                onRetry={() => void historyQuery.refetch()}
                retrying={historyQuery.isFetching}
              />
            ) : (
              <ErrorBlock
                error={historyQuery.error}
                title="Không tải được lịch sử đăng ký"
                onRetry={() => void historyQuery.refetch()}
                retrying={historyQuery.isFetching}
              />
            )
          ) : (historyQuery.data ?? []).length === 0 ? (
            <EmptyBlock>Chưa có lịch sử thay đổi.</EmptyBlock>
          ) : (
            <ul className="space-y-2">
              {(historyQuery.data ?? []).map((entry, index) => (
                <li key={entry.id ?? index} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{statusLabel(entry)}</span>
                    {entry.status ? <StatusBadge status={entry.status} /> : null}
                    {entry.id !== undefined ? <span className={cn('font-mono text-xs', SA_MUTED)}>#{entry.id}</span> : null}
                  </div>
                  <dl className={cn('mt-1 grid gap-1 text-xs', SA_MUTED)}>
                    <div>Bắt đầu: {formatDate(entry.starts_at ?? null, '—')}</div>
                    <div>Hết hạn: {formatDate(entry.ends_at ?? null, 'Không thời hạn')}</div>
                    {entry.trial_ends_at ? <div>Kết thúc dùng thử: {formatDate(entry.trial_ends_at, '—')}</div> : null}
                    {entry.cancelled_at ? <div>Hủy lúc: {formatDate(entry.cancelled_at, '—')}</div> : null}
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      ) : null}
    </section>
  );
}

function SubscriptionsFallback() {
  return (
    <section className="space-y-4" aria-busy="true">
      <PageHeader title="Đăng ký gói" />
      <LoadingBlock label="Đang tải…" />
    </section>
  );
}

function SubscriptionsSearchParams() {
  const searchParams = useSearchParams();
  const rawFilter = searchParams.get('filter')?.trim();
  const initialFilter: FilterValue =
    rawFilter === 'active' || rawFilter === 'expiring' || rawFilter === 'expired'
      ? rawFilter
      : 'all';
  return (
    <SubscriptionsContent
      initialFilter={initialFilter}
      initialPlanId={searchParams.get('plan_id')?.trim() || ''}
      initialStatus={searchParams.get('status')?.trim() || ''}
    />
  );
}

export default function SuperadminSubscriptionsPage() {
  return (
    <Suspense fallback={<SubscriptionsFallback />}>
      <SubscriptionsSearchParams />
    </Suspense>
  );
}
