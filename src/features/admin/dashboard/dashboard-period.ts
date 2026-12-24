import {
  addDaysIso,
  daysInMonth,
  formatIsoDateDisplay,
  isValidIsoDate,
  vietnamTodayIso,
} from "@/lib/date-utils";
import type { DashboardGroupBy } from "./dashboard-format";

export const DASHBOARD_MIN_DATE = "1900-01-01";
export const DASHBOARD_MAX_DATE = "2100-12-31";
export const DASHBOARD_MAX_RANGE_DAYS = 3660;
export const DASHBOARD_MAX_BUCKETS = 3660;

export type DashboardPeriodMode = "day" | "month" | "quarter" | "year" | "custom";

export type DashboardFilters = {
  from: string;
  to: string;
  group_by: DashboardGroupBy;
};

export type DashboardDraft = {
  mode: DashboardPeriodMode;
  day: string;
  month: string;
  quarter: number;
  quarterYear: number;
  year: number;
  customFrom: string;
  customTo: string;
  groupBy: DashboardGroupBy;
};

export const DASHBOARD_GROUP_OPTIONS: ReadonlyArray<{
  value: DashboardGroupBy;
  label: string;
}> = [
  { value: "day", label: "Ngày" },
  { value: "month", label: "Tháng" },
  { value: "quarter", label: "Quý" },
  { value: "year", label: "Năm" },
];

export const DASHBOARD_MODE_OPTIONS: ReadonlyArray<{
  value: DashboardPeriodMode;
  label: string;
}> = [
  { value: "day", label: "Ngày" },
  { value: "month", label: "Tháng" },
  { value: "quarter", label: "Quý" },
  { value: "year", label: "Năm" },
  { value: "custom", label: "Tùy chọn" },
];

const isCalendarYear = (value: number): boolean =>
  Number.isInteger(value) && value >= 1900 && value <= 2100;

const pad2 = (value: number): string => String(value).padStart(2, "0");

const lastDayOfMonthIso = (year: number, month: number): string =>
  `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`;

const utcDay = (isoDate: string): number => {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

const inclusiveDays = (from: string, to: string): number =>
  Math.floor((utcDay(to) - utcDay(from)) / 86_400_000) + 1;

const reportBucketCount = (
  from: string,
  to: string,
  groupBy: DashboardGroupBy,
): number => {
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);

  switch (groupBy) {
    case "month":
      return (toYear - fromYear) * 12 + (toMonth - fromMonth) + 1;
    case "quarter":
      return (
        (toYear - fromYear) * 4 +
        Math.floor((toMonth - 1) / 3) -
        Math.floor((fromMonth - 1) / 3) +
        1
      );
    case "year":
      return toYear - fromYear + 1;
    default:
      return inclusiveDays(from, to);
  }
};

export const initialDashboardDraft = (now: Date = new Date()): DashboardDraft => {
  const today = vietnamTodayIso(now);
  const [year, month] = today.split("-").map(Number);
  const quarter = Math.floor((month - 1) / 3) + 1;

  return {
    mode: "custom",
    day: today,
    month: `${year}-${pad2(month)}`,
    quarter,
    quarterYear: year,
    year,
    customFrom: addDaysIso(today, -29),
    customTo: today,
    groupBy: "day",
  };
};

export type ResolvedDashboardDraft =
  | { filters: DashboardFilters; error: null }
  | { filters: null; error: string };

export const resolveDashboardDraft = (draft: DashboardDraft): ResolvedDashboardDraft => {
  let from = "";
  let to = "";

  if (draft.mode === "day") {
    if (!isValidIsoDate(draft.day)) {
      return { filters: null, error: "Ngày báo cáo không hợp lệ." };
    }
    from = draft.day;
    to = draft.day;
  } else if (draft.mode === "month") {
    const match = /^(\d{4})-(\d{2})$/.exec(draft.month);
    const year = match ? Number(match[1]) : NaN;
    const month = match ? Number(match[2]) : NaN;

    if (!match || !isCalendarYear(year) || month < 1 || month > 12) {
      return { filters: null, error: "Tháng báo cáo không hợp lệ." };
    }

    from = `${year}-${pad2(month)}-01`;
    to = lastDayOfMonthIso(year, month);
  } else if (draft.mode === "quarter") {
    if (
      !Number.isInteger(draft.quarter) ||
      draft.quarter < 1 ||
      draft.quarter > 4 ||
      !isCalendarYear(draft.quarterYear)
    ) {
      return { filters: null, error: "Quý báo cáo không hợp lệ." };
    }

    const startMonth = (draft.quarter - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    from = `${draft.quarterYear}-${pad2(startMonth)}-01`;
    to = lastDayOfMonthIso(draft.quarterYear, endMonth);
  } else if (draft.mode === "year") {
    if (!isCalendarYear(draft.year)) {
      return { filters: null, error: "Năm báo cáo không hợp lệ." };
    }

    from = `${draft.year}-01-01`;
    to = `${draft.year}-12-31`;
  } else {
    if (!isValidIsoDate(draft.customFrom) || !isValidIsoDate(draft.customTo)) {
      return { filters: null, error: "Ngày báo cáo không hợp lệ." };
    }
    if (draft.customFrom > draft.customTo) {
      return { filters: null, error: "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc." };
    }

    from = draft.customFrom;
    to = draft.customTo;
  }

  if (from < DASHBOARD_MIN_DATE || to > DASHBOARD_MAX_DATE) {
    return {
      filters: null,
      error: "Ngày báo cáo phải nằm trong khoảng từ 01/01/1900 đến 31/12/2100.",
    };
  }

  const days = inclusiveDays(from, to);

  if (days > DASHBOARD_MAX_RANGE_DAYS) {
    return {
      filters: null,
      error: `Khoảng ngày báo cáo vượt quá giới hạn ${DASHBOARD_MAX_RANGE_DAYS} ngày.`,
    };
  }

  if (reportBucketCount(from, to, draft.groupBy) > DASHBOARD_MAX_BUCKETS) {
    return {
      filters: null,
      error: `Số mốc báo cáo vượt quá giới hạn ${DASHBOARD_MAX_BUCKETS} mốc.`,
    };
  }

  return {
    filters: { from, to, group_by: draft.groupBy },
    error: null,
  };
};

export const dashboardGroupLabel = (groupBy: string | undefined): string => {
  switch (groupBy) {
    case "month":
      return "tháng";
    case "quarter":
      return "quý";
    case "year":
      return "năm";
    default:
      return "ngày";
  }
};

export const dashboardPeriodDescription = (
  filters: DashboardFilters | null,
  rangeLabel: string | undefined,
  groupBy: string | undefined,
): { periodText: string; groupText: string } => {
  const groupText = dashboardGroupLabel(groupBy ?? filters?.group_by);
  const fallbackPeriod = filters
    ? `${formatIsoDateDisplay(filters.from)} – ${formatIsoDateDisplay(filters.to)}`
    : "30 ngày gần đây";
  const periodText = rangeLabel ?? fallbackPeriod;

  return { periodText, groupText };
};
