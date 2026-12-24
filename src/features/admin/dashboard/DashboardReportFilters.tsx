"use client";

import { SectionCard } from "@/components/admin/AdminUI";
import { ADMIN_ACTION_PRIMARY_BUTTON } from "@/components/admin/adminButtonStyles";
import { DatePicker } from "@/components/ui/date-picker";
import { APP_FIELD_CONTROL_CLASS } from "@/components/ui/field-control";
import type { DashboardGroupBy } from "./dashboard-format";
import {
  DASHBOARD_GROUP_OPTIONS,
  DASHBOARD_MODE_OPTIONS,
  type DashboardDraft,
  type DashboardPeriodMode,
} from "./dashboard-period";

type DashboardReportFiltersProps = {
  draft: DashboardDraft;
  error: string | null;
  onChange: (draft: DashboardDraft) => void;
  onApply: () => void;
};

const labelClass = "block text-xs font-semibold text-[var(--app-card-foreground)]";

export default function DashboardReportFilters({
  draft,
  error,
  onChange,
  onApply,
}: DashboardReportFiltersProps) {
  const update = (patch: Partial<DashboardDraft>) => onChange({ ...draft, ...patch });

  return (
    <SectionCard
      title="Kỳ báo cáo"
      description="Chọn kỳ báo cáo theo lịch và cách nhóm dữ liệu biểu đồ độc lập, sau đó bấm Áp dụng."
      bodyClassName="space-y-3"
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <label htmlFor="dashboard-period-mode" className={labelClass}>
            Loại kỳ
          </label>
          <select
            id="dashboard-period-mode"
            value={draft.mode}
            onChange={(event) =>
              update({ mode: event.target.value as DashboardPeriodMode })
            }
            className={`mt-1 ${APP_FIELD_CONTROL_CLASS}`}
          >
            {DASHBOARD_MODE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {draft.mode === "day" ? (
          <div>
            <label htmlFor="dashboard-day" className={labelClass}>
              Ngày
            </label>
            <DatePicker
              id="dashboard-day"
              mode="date"
              value={draft.day}
              onChange={(value) => update({ day: value })}
              errorId="dashboard-day-error"
              className="mt-1"
            />
          </div>
        ) : null}

        {draft.mode === "month" ? (
          <div>
            <label htmlFor="dashboard-month" className={labelClass}>
              Tháng
            </label>
            <input
              id="dashboard-month"
              type="month"
              value={draft.month}
              onChange={(event) => update({ month: event.target.value })}
              className={`mt-1 ${APP_FIELD_CONTROL_CLASS}`}
            />
          </div>
        ) : null}

        {draft.mode === "quarter" ? (
          <>
            <div>
              <label htmlFor="dashboard-quarter" className={labelClass}>
                Quý
              </label>
              <select
                id="dashboard-quarter"
                value={draft.quarter}
                onChange={(event) => update({ quarter: Number(event.target.value) })}
                className={`mt-1 ${APP_FIELD_CONTROL_CLASS}`}
              >
                {[1, 2, 3, 4].map((quarter) => (
                  <option key={quarter} value={quarter}>
                    Quý {quarter}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dashboard-quarter-year" className={labelClass}>
                Năm của quý
              </label>
              <input
                id="dashboard-quarter-year"
                type="number"
                min={1900}
                max={2100}
                value={draft.quarterYear}
                onChange={(event) =>
                  update({ quarterYear: Number(event.target.value) })
                }
                className={`mt-1 ${APP_FIELD_CONTROL_CLASS}`}
              />
            </div>
          </>
        ) : null}

        {draft.mode === "year" ? (
          <div>
            <label htmlFor="dashboard-year" className={labelClass}>
              Năm
            </label>
            <input
              id="dashboard-year"
              type="number"
              min={1900}
              max={2100}
              value={draft.year}
              onChange={(event) => update({ year: Number(event.target.value) })}
              className={`mt-1 ${APP_FIELD_CONTROL_CLASS}`}
            />
          </div>
        ) : null}

        {draft.mode === "custom" ? (
          <>
            <div>
              <label htmlFor="dashboard-from" className={labelClass}>
                Từ ngày
              </label>
              <DatePicker
                id="dashboard-from"
                mode="date"
                value={draft.customFrom}
                onChange={(value) => update({ customFrom: value })}
                errorId="dashboard-from-error"
                className="mt-1"
              />
            </div>
            <div>
              <label htmlFor="dashboard-to" className={labelClass}>
                Đến ngày
              </label>
              <DatePicker
                id="dashboard-to"
                mode="date"
                value={draft.customTo}
                onChange={(value) => update({ customTo: value })}
                errorId="dashboard-to-error"
                className="mt-1"
              />
            </div>
          </>
        ) : null}

        <div>
          <label htmlFor="dashboard-group-by" className={labelClass}>
            Nhóm theo
          </label>
          <select
            id="dashboard-group-by"
            value={draft.groupBy}
            onChange={(event) =>
              update({ groupBy: event.target.value as DashboardGroupBy })
            }
            className={`mt-1 ${APP_FIELD_CONTROL_CLASS}`}
          >
            {DASHBOARD_GROUP_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onApply} className={ADMIN_ACTION_PRIMARY_BUTTON}>
          Áp dụng
        </button>
        {error ? (
          <p role="alert" className="text-sm font-medium text-[var(--app-danger)]">
            {error}
          </p>
        ) : null}
      </div>
    </SectionCard>
  );
}
