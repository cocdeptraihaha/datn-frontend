"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { History, Mail, RefreshCw, RotateCcw, Save, Settings } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  isApiUnavailable,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  ConfirmDialog,
  EmptyBlock,
  ErrorBlock,
  FieldError,
  LoadingBlock,
  Notice,
  PageHeader,
  Panel,
  ResourceTable,
  RetryButton,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

const K_NAME = "platform.name";
const K_SUPPORT_EMAIL = "platform.support_email";
const K_MAINTENANCE = "platform.maintenance";
const K_TEST_SECRET = "platform.test_secret";
const MAINTENANCE_SCOPES = [
  { value: "storefront", label: "Storefront (khách)" },
  { value: "merchant_admin", label: "Merchant Admin" },
] as const;

type SettingEntry = {
  value?: unknown;
  has_value?: boolean;
  is_secret?: boolean;
  type?: string | null;
};

type MaintenanceValue = {
  enabled?: boolean;
  scopes?: string[];
  message?: string;
};

type SettingsPayload = {
  settings?: Record<string, SettingEntry> | null;
  maintenance?: MaintenanceValue | null;
};

type SettingsHistory = {
  id: string | number;
  key?: string | null;
  old_value?: unknown;
  new_value?: unknown;
  is_secret?: boolean;
  actor_id?: string | number | null;
  reason?: string | null;
  created_at?: string | null;
};

type FormState = {
  platformName: string;
  supportEmail: string;
  maintenanceEnabled: boolean;
  maintenanceScopes: string[];
  maintenanceMessage: string;
  testSecret: string;
  reason: string;
};

const valueText = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
};

const toForm = (payload: SettingsPayload): FormState => {
  const settings = payload.settings ?? {};
  const maintenanceValue =
    (settings[K_MAINTENANCE]?.value as MaintenanceValue | undefined) ??
    payload.maintenance ??
    {};
  return {
    platformName: valueText(settings[K_NAME]?.value),
    supportEmail: valueText(settings[K_SUPPORT_EMAIL]?.value),
    maintenanceEnabled: Boolean(maintenanceValue.enabled),
    maintenanceScopes: Array.isArray(maintenanceValue.scopes) && maintenanceValue.scopes.length > 0
      ? maintenanceValue.scopes
      : ["storefront", "merchant_admin"],
    maintenanceMessage: maintenanceValue.message || "Hệ thống đang bảo trì.",
    testSecret: "",
    reason: "",
  };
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

function SettingsEditor({ initial, canManage }: { initial: SettingsPayload; canManage: boolean }) {
  const [form, setForm] = useState<FormState>(() => toForm(initial));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [testEmail, setTestEmail] = useState("");
  const [testBusy, setTestBusy] = useState(false);
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const secretHasValue = Boolean(initial.settings?.[K_TEST_SECRET]?.has_value);
  const secretMaskedValue = valueText(initial.settings?.[K_TEST_SECRET]?.value);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const toggleScope = (scope: string) => {
    setForm((prev) => ({
      ...prev,
      maintenanceScopes: prev.maintenanceScopes.includes(scope)
        ? prev.maintenanceScopes.filter((item) => item !== scope)
        : [...prev.maintenanceScopes, scope],
    }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (!form.platformName.trim()) next.platformName = "Vui lòng nhập tên nền tảng.";
    if (!form.supportEmail.trim()) next.supportEmail = "Vui lòng nhập email hỗ trợ.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.supportEmail.trim())) {
      next.supportEmail = "Email hỗ trợ không hợp lệ.";
    }
    if (form.maintenanceEnabled && form.maintenanceScopes.length === 0) {
      next.maintenanceScopes = "Chọn ít nhất một phạm vi bảo trì.";
    }
    if (form.maintenanceEnabled && !form.maintenanceMessage.trim()) {
      next.maintenanceMessage = "Vui lòng nhập thông báo bảo trì khi bật.";
    }
    if (form.testSecret.length > 500) next.testSecret = "Bí mật tối đa 500 ký tự.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!canManage || saving) return;
    if (!validate()) return;
    setSaving(true);
    setApiError(null);
    const settings: Record<string, unknown> = {
      [K_NAME]: form.platformName.trim(),
      [K_SUPPORT_EMAIL]: form.supportEmail.trim(),
      [K_MAINTENANCE]: {
        enabled: form.maintenanceEnabled,
        scopes: form.maintenanceScopes,
        message: form.maintenanceMessage.trim() || "Hệ thống đang bảo trì.",
      },
    };
    if (form.testSecret.trim()) {
      settings[K_TEST_SECRET] = form.testSecret.trim();
    }
    try {
      await api.put("/superadmin/settings", {
        settings,
        reason: form.reason.trim() || undefined,
      });
      toast.success("Đã lưu cấu hình nền tảng.");
      setForm((prev) => ({ ...prev, testSecret: "", reason: "" }));
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const map: Record<string, keyof FormState> = {
        [K_NAME]: "platformName",
        [K_SUPPORT_EMAIL]: "supportEmail",
        [K_MAINTENANCE]: "maintenanceMessage",
        [`settings.${K_NAME}`]: "platformName",
        [`settings.${K_SUPPORT_EMAIL}`]: "supportEmail",
        [`settings.${K_MAINTENANCE}`]: "maintenanceMessage",
        [`settings.${K_MAINTENANCE}.message`]: "maintenanceMessage",
        [`settings.${K_TEST_SECRET}`]: "testSecret",
      };
      const next: Partial<Record<keyof FormState, string>> = {};
      for (const [apiKey, formKey] of Object.entries(map)) {
        const msg = firstFieldError(fieldErrors, apiKey);
        if (msg) next[formKey] = msg;
      }
      setErrors(next);
      const message = describeMutationError(error, "Lưu cấu hình thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const sendTestEmail = async () => {
    if (!canManage || testBusy) return;
    const recipient = testEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      setTestError("Vui lòng nhập email nhận hợp lệ.");
      setTestMessage(null);
      return;
    }
    setTestBusy(true);
    setTestError(null);
    setTestMessage(null);
    try {
      await api.post("/superadmin/settings/test-email", { email: recipient });
      setTestMessage(`Đã gửi email thử nghiệm tới ${recipient}.`);
      toast.success("Đã gửi email thử nghiệm.");
    } catch (error: unknown) {
      const message = describeMutationError(error, "Gửi email thử nghiệm thất bại.");
      setTestError(message);
      toast.error(message);
    } finally {
      setTestBusy(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Thông tin nền tảng" actions={<Settings className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
        <div className="space-y-3">
          <div>
            <label htmlFor="settings-platform-name" className={SA_LABEL}>Tên nền tảng *</label>
            <input
              id="settings-platform-name"
              value={form.platformName}
              onChange={(event) => update("platformName", event.target.value)}
              disabled={!canManage}
              aria-invalid={errors.platformName ? true : undefined}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FieldError id="settings-platform-name-error" message={errors.platformName} />
          </div>
          <div>
            <label htmlFor="settings-support-email" className={SA_LABEL}>Email hỗ trợ *</label>
            <input
              id="settings-support-email"
              type="email"
              value={form.supportEmail}
              onChange={(event) => update("supportEmail", event.target.value)}
              disabled={!canManage}
              aria-invalid={errors.supportEmail ? true : undefined}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FieldError id="settings-support-email-error" message={errors.supportEmail} />
            <p className={cn("mt-1 text-xs", SA_MUTED)}>Email này hiển thị cho chủ cửa hàng khi shop bị tạm khóa.</p>
          </div>
        </div>
      </Panel>

      <Panel title="Chế độ bảo trì" description="Bảo trì không khóa cổng Super Admin để vẫn tắt được chế độ này.">
        <div className="space-y-3">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.maintenanceEnabled}
              onChange={(event) => update("maintenanceEnabled", event.target.checked)}
              disabled={!canManage}
              className="mt-1 h-4 w-4"
            />
            <span>
              Bật chế độ bảo trì
              <span className={cn("block text-xs", SA_MUTED)}>
                Backend chặn theo phạm vi đã chọn và luôn cho phép đường quản trị.
              </span>
            </span>
          </label>
          <fieldset>
            <legend className={SA_LABEL}>Phạm vi bảo trì</legend>
            <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
              {MAINTENANCE_SCOPES.map((scope) => (
                <label key={scope.value} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.maintenanceScopes.includes(scope.value)}
                    onChange={() => toggleScope(scope.value)}
                    disabled={!canManage}
                    className="mt-1 h-4 w-4"
                  />
                  <span>
                    {scope.label}
                    <span className={cn("block font-mono text-[11px]", SA_MUTED)}>{scope.value}</span>
                  </span>
                </label>
              ))}
            </div>
            <FieldError id="settings-maintenance-scopes-error" message={errors.maintenanceScopes} />
          </fieldset>
          <div>
            <label htmlFor="settings-maintenance-message" className={SA_LABEL}>Thông báo bảo trì</label>
            <textarea
              id="settings-maintenance-message"
              value={form.maintenanceMessage}
              onChange={(event) => update("maintenanceMessage", event.target.value)}
              disabled={!canManage}
              rows={3}
              aria-invalid={errors.maintenanceMessage ? true : undefined}
              className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
            />
            <FieldError id="settings-maintenance-message-error" message={errors.maintenanceMessage} />
          </div>
        </div>
      </Panel>

      <Panel title="Bí mật cấu hình & email thử nghiệm" actions={<Mail className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
        <div className="space-y-3">
          <div>
            <label htmlFor="settings-test-secret" className={SA_LABEL}>
              Bí mật thử nghiệm {secretHasValue ? `(đã cấu hình: ${secretMaskedValue || "********"})` : "(chưa cấu hình)"}
            </label>
            <input
              id="settings-test-secret"
              type="password"
              value={form.testSecret}
              onChange={(event) => update("testSecret", event.target.value)}
              disabled={!canManage}
              autoComplete="new-password"
              placeholder={secretHasValue ? "Để trống để giữ nguyên bí mật hiện tại" : "Nhập giá trị bí mật"}
              aria-invalid={errors.testSecret ? true : undefined}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FieldError id="settings-test-secret-error" message={errors.testSecret} />
            <p className={cn("mt-1 text-xs", SA_MUTED)}>
              API chỉ trả `********` cho bí mật đã cấu hình; gửi lại đúng chuỗi che sẽ được bỏ qua, giá trị mới được mã hóa khi lưu.
            </p>
          </div>

          <div className="border-t border-[var(--sa-border)] pt-4">
            <h3 className={SA_LABEL}>Gửi email thử nghiệm</h3>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <label htmlFor="settings-test-email" className="sr-only">Email nhận thử nghiệm</label>
              <input
                id="settings-test-email"
                type="email"
                value={testEmail}
                onChange={(event) => setTestEmail(event.target.value)}
                disabled={!canManage}
                placeholder="test@example.com"
                className={cn(SA_INPUT, SA_FOCUS)}
              />
              <button
                type="button"
                onClick={() => void sendTestEmail()}
                disabled={!canManage || testBusy}
                className={cn(SA_BTN_SECONDARY, "shrink-0", SA_FOCUS)}
              >
                {testBusy ? "Đang gửi…" : "Gửi thử"}
              </button>
            </div>
            <FieldError id="settings-test-email-error" message={testError || undefined} />
            {testMessage ? (
              <p role="status" className="mt-2 text-xs font-medium text-[var(--sa-accent)]">{testMessage}</p>
            ) : null}
            <p className={cn("mt-2 text-xs", SA_MUTED)}>
              Gửi thật qua mailer đã cấu hình của backend; lỗi mailer trả 502 và được ghi audit.
            </p>
          </div>
        </div>
      </Panel>

      <Panel title="Lưu cấu hình" className="flex flex-col justify-between">
        <div className="space-y-3">
          <div>
            <label htmlFor="settings-reason" className={SA_LABEL}>Lý do thay đổi (không bắt buộc)</label>
            <input
              id="settings-reason"
              value={form.reason}
              onChange={(event) => update("reason", event.target.value)}
              disabled={!canManage}
              placeholder="Ví dụ: bật bảo trì storefront tối nay"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
          {!canManage ? (
            <Notice tone="muted">Bạn chỉ có quyền xem cấu hình; không thể chỉnh sửa.</Notice>
          ) : (
            <p className={cn("text-sm", SA_MUTED)}>
              Cấu hình sai bị backend từ chối theo schema; dữ liệu form được giữ nguyên khi lỗi để sửa và gửi lại. Mỗi lần lưu ghi lịch sử có thể khôi phục.
            </p>
          )}
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={() => void save()} disabled={!canManage || saving} className={cn(SA_BTN, SA_FOCUS)}>
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? "Đang lưu…" : "Lưu cấu hình"}
          </button>
        </div>
      </Panel>
    </div>
  );
}

export default function SuperAdminSettingsPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.settingsView);
  const canManage = access.can(PERMISSIONS.settingsManage);

  const settingsQuery = useQuery({
    queryKey: ["superadmin", "settings"],
    queryFn: async () => unwrapData<SettingsPayload | null>((await api.get("/superadmin/settings")).data) ?? null,
    enabled: canView,
  });

  const historyList = useSuperAdminList<SettingsHistory>("settings/history", undefined, canView);

  const [restoreTarget, setRestoreTarget] = useState<SettingsHistory | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản trị hệ thống" title="Cài đặt nền tảng" />
        <AccessDeniedBlock message="Bạn không có quyền xem cài đặt nền tảng (settings.view)." />
      </div>
    );
  }

  const confirmRestore = async () => {
    if (!restoreTarget || restoreBusy) return;
    setRestoreBusy(true);
    setRestoreError(null);
    try {
      await api.post(`/superadmin/settings/history/${encodeURIComponent(String(restoreTarget.id))}/restore`);
      toast.success("Đã khôi phục cấu hình từ lịch sử.");
      setRestoreTarget(null);
      void settingsQuery.refetch();
      void historyList.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Khôi phục cấu hình thất bại.");
      setRestoreError(message);
      toast.error(message);
    } finally {
      setRestoreBusy(false);
    }
  };

  const historyColumns: ResourceColumn<SettingsHistory>[] = [
    {
      key: "time",
      header: "Thời điểm",
      className: "whitespace-nowrap",
      render: (entry) => <span className={cn("text-xs", SA_MUTED)}>{dateTime(entry.created_at)}</span>,
    },
    {
      key: "key",
      header: "Cấu hình",
      render: (entry) => (
        <div>
          <p className="font-mono text-xs font-semibold">{entry.key || "—"}</p>
          {entry.reason ? <p className={cn("text-xs", SA_MUTED)}>Lý do: {entry.reason}</p> : null}
        </div>
      ),
    },
    {
      key: "values",
      header: "Trước → Sau",
      render: (entry) => (
        <div className="max-w-[360px] break-all text-xs">
          <p className={SA_MUTED}>Trước: {entry.is_secret ? "********" : valueText(entry.old_value) || "—"}</p>
          <p>Sau: {entry.is_secret ? "********" : valueText(entry.new_value) || "—"}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: "Người thực hiện",
      render: (entry) => (
        <span className="text-xs">{entry.actor_id !== null && entry.actor_id !== undefined ? `#${entry.actor_id}` : "Hệ thống"}</span>
      ),
    },
  ];
  if (canManage) {
    historyColumns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (entry) => (
        <button
          type="button"
          onClick={() => {
            setRestoreError(null);
            setRestoreTarget(entry);
          }}
          className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Khôi phục
        </button>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản trị hệ thống"
        title="Cài đặt nền tảng"
        description="Cấu hình chung, email thử nghiệm, bật/tắt bảo trì theo phạm vi (storefront/merchant_admin) và lịch sử thay đổi có thể khôi phục. Bí mật được che và không trả về từ API."
        actions={
          <button
            type="button"
            onClick={() => {
              void settingsQuery.refetch();
              void historyList.refetch();
            }}
            disabled={settingsQuery.isFetching || historyList.isFetching}
            className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
          >
            <RefreshCw className={cn("h-4 w-4", (settingsQuery.isFetching || historyList.isFetching) && "motion-safe:animate-spin")} aria-hidden="true" />
            Làm mới
          </button>
        }
      />

      {settingsQuery.isLoading ? (
        <LoadingBlock label="Đang tải cấu hình nền tảng…" />
      ) : settingsQuery.isError ? (
        <div className="space-y-3">
          {isApiUnavailable(settingsQuery.error) ? (
            <ApiUnavailableBlock endpoint="GET /superadmin/settings" onRetry={() => void settingsQuery.refetch()} retrying={settingsQuery.isFetching} />
          ) : (
            <ErrorBlock error={settingsQuery.error} onRetry={() => void settingsQuery.refetch()} retrying={settingsQuery.isFetching} />
          )}
          <RetryButton onClick={() => void settingsQuery.refetch()} busy={settingsQuery.isFetching} />
        </div>
      ) : !settingsQuery.data ? (
        <EmptyBlock>API chưa trả dữ liệu cấu hình.</EmptyBlock>
      ) : (
        <SettingsEditor initial={settingsQuery.data} canManage={canManage} />
      )}

      <Panel title="Lịch sử thay đổi cấu hình" actions={<History className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
        <ResourceTable
          label="Lịch sử thay đổi cài đặt nền tảng"
          rows={historyList.rows}
          columns={historyColumns}
          rowKey={(entry) => entry.id}
          loading={historyList.isLoading}
          error={historyList.isError ? historyList.error : null}
          isFetching={historyList.isFetching}
          onRetry={() => void historyList.refetch()}
          itemLabel="bản ghi"
          emptyMessage="Chưa có lịch sử thay đổi cấu hình."
          minWidth={820}
        />
      </Panel>

      {restoreTarget ? (
        <ConfirmDialog
          title="Khôi phục cấu hình"
          description={`Khôi phục cấu hình "${restoreTarget.key || "—"}" về giá trị lúc ${dateTime(restoreTarget.created_at)}?`}
          confirmLabel="Khôi phục"
          tone="danger"
          busy={restoreBusy}
          error={restoreError}
          onCancel={() => setRestoreTarget(null)}
          onConfirm={() => void confirmRestore()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            Giá trị hiện tại sẽ được thay bằng giá trị trước đó; phiên bản hiện tại vẫn được lưu vào lịch sử. Bí mật chỉ khôi phục bản mã hóa cũ, không hiển thị.
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
