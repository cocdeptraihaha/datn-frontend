"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Save,
  Settings2,
} from "lucide-react";
import api from "@/lib/api";
import { aiSettingAllowedByPlan, buildAiMemberScope, getAiSettings } from "@/lib/aiAssistant";
import { queryKeys } from "@/lib/query-keys";
import { useAccessToken } from "@/lib/useAccessToken";
import { cn } from "@/lib/utils";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { AdminCard, PageHeader } from "@/components/admin/AdminUI";
import {
  AI_SETTING_DESCRIPTIONS,
  AI_SETTING_GROUPS,
  AI_SETTING_LABELS,
  buildAiSettingsPayload,
  capabilityLabel,
  describeAiError,
  parseAiSettings,
} from "../contract";
import type { AiSettingKey, AiSettings, AiSettingsResponse } from "../types";

type DraftState = {
  key: string;
  values: AiSettings;
};

function AiSettingsPanelContent({
  tenantId,
  accessLoading,
  memberScope,
}: {
  tenantId: string | null;
  accessLoading: boolean;
  memberScope: string;
}) {
  const queryClient = useQueryClient();

  const [draftState, setDraftState] = useState<DraftState | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const saveSequenceRef = useRef(0);

  useEffect(() => {
    return () => {
      saveSequenceRef.current += 1;
    };
  }, []);

  const settingsQuery = useQuery({
    queryKey: queryKeys.adminAiSettings(tenantId, memberScope),
    queryFn: () => getAiSettings(tenantId ?? ""),
    enabled: !accessLoading && Boolean(tenantId),
    retry: false,
    staleTime: 60_000,
  });

  const data = settingsQuery.data ?? null;
  const dataKey = data
    ? `${tenantId ?? ""}:${memberScope}:${JSON.stringify(data.settings)}`
    : "";
  const draft = data
    ? draftState?.key === dataKey
      ? draftState.values
      : data.settings
    : null;

  const header = (
    <PageHeader
      eyebrow="Trợ lý AI"
      title="Cài đặt trợ lý AI"
      description="Bật tắt từng trợ lý và phạm vi chủ đề được phép trả lời theo từng cửa hàng."
      actions={data?.plan_features?.ai_admin === false ? undefined : (
        <Link
          href="/admin?assistant=open"
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2.5 text-sm font-semibold text-[var(--app-card-foreground)] transition-colors hover:border-[var(--app-focus)] hover:text-[var(--app-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          <Bot className="h-4 w-4" aria-hidden="true" />
          Mở trợ lý AI
        </Link>
      )}
    />
  );

  if (accessLoading || (settingsQuery.isPending && !data && Boolean(tenantId))) {
    return (
      <div className="space-y-5">
        {header}
        <AdminCard>
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-[var(--app-muted-foreground)]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang tải cài đặt trợ lý AI...
          </div>
        </AdminCard>
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        {header}
        <AdminCard>
          <p role="alert" className="p-6 text-sm text-[var(--app-danger)]">
            Chưa xác định được cửa hàng đang quản lý. Vui lòng chọn cửa hàng và thử lại.
          </p>
        </AdminCard>
      </div>
    );
  }

  if (settingsQuery.isError && !data) {
    return (
      <div className="space-y-5">
        {header}
        <AdminCard>
          <div className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center">
            <p role="alert" className="flex-1 text-sm text-[var(--app-danger)]">
              {describeAiError(settingsQuery.error, "settings")}
            </p>
            <button
              type="button"
              onClick={() => void settingsQuery.refetch()}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3.5 py-2 text-sm font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </button>
          </div>
        </AdminCard>
      </div>
    );
  }

  if (!data || !draft) {
    return (
      <div className="space-y-5">
        {header}
        <AdminCard>
          <p className="p-6 text-sm text-[var(--app-muted-foreground)]">
            Không có dữ liệu cài đặt trợ lý AI.
          </p>
        </AdminCard>
      </div>
    );
  }

  const isOwner = data.owner;
  const currentSettings = draft;
  const visibleGroups = AI_SETTING_GROUPS.map((group) => ({
    ...group,
    keys: group.keys.filter((key) => typeof currentSettings[key] === "boolean"),
  })).filter((group) => group.keys.length > 0);

  const toggleSetting = (key: AiSettingKey) => {
    if (!isOwner || saving || !aiSettingAllowedByPlan(data.plan_features, key)) return;
    setDraftState((current) => {
      const base = current?.key === dataKey ? current.values : data.settings;
      const nextValue = !(base[key] === true);
      return {
        key: dataKey,
        values: { ...base, [key]: nextValue },
      };
    });
    setSavedNotice(null);
    setSaveError(null);
  };

  const handleSave = async () => {
    if (!isOwner || !draft || saving) return;
    const payload = buildAiSettingsPayload(draft);
    const sequence = ++saveSequenceRef.current;
    setSaving(true);
    setSaveError(null);
    setSavedNotice(null);

    try {
      const response = await api.put("/admin/ai/settings", payload, {
        headers: { "X-Tenant-Id": tenantId },
      });
      if (sequence !== saveSequenceRef.current) return;

      const parsed: AiSettingsResponse | null = parseAiSettings(response?.data);
      if (!parsed) {
        setSaveError("Phản hồi cài đặt AI không hợp lệ. Vui lòng thử lại.");
        return;
      }

      queryClient.setQueryData(queryKeys.adminAiSettings(tenantId, memberScope), parsed);
      void queryClient.invalidateQueries({ queryKey: ["admin-ai-settings", tenantId] });
      setDraftState(null);
      setSavedNotice("Đã lưu cài đặt trợ lý AI.");
    } catch (requestError) {
      if (sequence !== saveSequenceRef.current) return;
      setSaveError(describeAiError(requestError, "settings"));
    } finally {
      if (sequence === saveSequenceRef.current) {
        setSaving(false);
      }
    }
  };

  return (
    <div className="space-y-5">
      {header}

      {!data.configured ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold">Chưa cấu hình khóa AI</p>
            <p>
              Bạn vẫn có thể bật hoặc tắt từng phạm vi bên dưới. Tóm tắt và tra cứu nhanh của trợ lý merchant hoạt động theo quyền đã bật;
              câu hỏi tự do và các chức năng tạo nội dung cần khóa AI của nền tảng.
            </p>
          </div>
        </div>
      ) : null}

      {!isOwner ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-muted)] px-4 py-3 text-sm text-[var(--app-muted-foreground)]"
        >
          <Settings2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="min-w-0">
            Bạn đang xem cài đặt hiệu lực của cửa hàng. Chỉ chủ cửa hàng mới có thể thay đổi cài
            đặt AI.
          </p>
        </div>
      ) : null}

      <AdminCard>
        <div className="border-b border-[var(--app-border)] px-5 py-4">
          <h2 className="text-sm font-semibold text-[var(--app-card-foreground)]">
            Phạm vi hoạt động
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
            Áp dụng riêng cho cửa hàng đang chọn. Trợ lý chỉ trả lời trong các chủ đề được bật.
          </p>
        </div>

        <div className="divide-y divide-[var(--app-border)]">
          {visibleGroups.map((group) => (
            <section key={group.key} className="p-5">
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-[var(--app-card-foreground)]">
                  {group.label}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
                  {group.description}
                </p>
              </div>

              <ul className="space-y-1.5">
                {group.keys.map((key) => {
                  const storedChecked = currentSettings[key] === true;
                  const blockedByPlan = !aiSettingAllowedByPlan(data.plan_features, key);
                  const checked = storedChecked && !blockedByPlan;
                  const descriptionId = `ai-setting-${key}-description`;
                  const disabled = !isOwner || saving || blockedByPlan;

                  return (
                    <li key={key}>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={AI_SETTING_LABELS[key]}
                        aria-describedby={descriptionId}
                        disabled={disabled}
                        onClick={() => toggleSetting(key)}
                        className="flex w-full items-start justify-between gap-4 rounded-xl border border-transparent px-3 py-2.5 text-left transition-colors hover:border-[var(--app-border)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:border-transparent disabled:hover:bg-transparent"
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-[var(--app-card-foreground)]">
                            {AI_SETTING_LABELS[key]}
                          </span>
                          <span
                            id={descriptionId}
                            className="mt-0.5 block text-xs text-[var(--app-muted-foreground)]"
                          >
                            {AI_SETTING_DESCRIPTIONS[key]}
                            {blockedByPlan ? <span className="mt-1 block font-medium text-[var(--app-warning)]">Gói hiện tại không hỗ trợ. {storedChecked ? "Tùy chọn đã lưu vẫn được giữ nguyên." : ""}</span> : null}
                          </span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors",
                            checked ? "bg-[var(--app-primary)]" : "bg-[var(--app-border)]",
                          )}
                        >
                          <span
                            className={cn(
                              "h-5 w-5 rounded-full bg-[var(--app-card)] shadow-sm transition-transform",
                              checked ? "translate-x-5" : "translate-x-0",
                            )}
                          />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </AdminCard>

      <AdminCard>
        <div className="border-b border-[var(--app-border)] px-5 py-4">
          <h2 className="text-sm font-semibold text-[var(--app-card-foreground)]">
            Chủ đề đang hoạt động
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
            Các chủ đề trợ lý AI hiện có thể trả lời theo cài đặt hiệu lực.
          </p>
        </div>
        <div className="p-5">
          {data.capabilities.length === 0 ? (
            <p className="text-sm text-[var(--app-muted-foreground)]">
              Chưa có chủ đề nào được bật.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2" aria-label="Chủ đề đang hoạt động">
              {data.capabilities.map((capability) => (
                <li
                  key={capability}
                  className="inline-flex items-center rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-1 text-xs font-medium text-[var(--app-success)]"
                >
                  {capabilityLabel(capability)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </AdminCard>

      {isOwner ? (
        <AdminCard>
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              {saveError ? (
                <p role="alert" className="text-sm font-medium text-[var(--app-danger)]">
                  {saveError}
                </p>
              ) : null}
              {savedNotice ? (
                <p
                  role="status"
                  className="flex items-center gap-1.5 text-sm font-medium text-[var(--app-success)]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {savedNotice}
                </p>
              ) : null}
              {!saveError && !savedNotice ? (
                <p className="text-xs text-[var(--app-muted-foreground)]">
                  Thay đổi áp dụng cho cửa hàng đang chọn sau khi lưu.
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || !draft}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              {saving ? "Đang lưu..." : "Lưu cài đặt"}
            </button>
          </div>
        </AdminCard>
      ) : null}
    </div>
  );
}

/**
 * Remounts the settings screen when the tenant or account changes so drafts,
 * notices and save guards never leak between stores.
 */
export default function AiSettingsPanel() {
  const { tenantId, role, permissions, loading } = useAdminAccess();
  const accessToken = useAccessToken();
  const memberScope = buildAiMemberScope({ role, permissions, token: accessToken });

  return (
    <AiSettingsPanelContent
      key={`${tenantId ?? ""}:${memberScope}`}
      tenantId={tenantId}
      accessLoading={loading}
      memberScope={memberScope}
    />
  );
}
