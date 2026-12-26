export const VIETNAM_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const VIETNAM_UTC_OFFSET_MINUTES = 7 * 60;

export type DateInputMode = "date" | "datetime";

export type DateRangePresetId = "today" | "yesterday" | "7d" | "30d" | "month";

export type DateRange = { from: string; to: string };

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_WALL_CLOCK_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DISPLAY_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const DISPLAY_DATE_TIME_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;

const vnDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: VIETNAM_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const vnDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: VIETNAM_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const readFormatterParts = (formatter: Intl.DateTimeFormat, date: Date) => {
  const parts = formatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: pick("hour"),
    minute: pick("minute"),
  };
};

const pad2 = (value: number) => String(value).padStart(2, "0");

export const daysInMonth = (year: number, month: number): number => {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return 0;
  }
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
};

export const isValidIsoDate = (value: string): boolean => {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
};

export const isValidWallClockDateTime = (value: string): boolean => {
  const match = ISO_WALL_CLOCK_PATTERN.exec(value);
  if (!match) return false;
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  if (!isValidIsoDate(date)) return false;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
};

export const normalizeIsoDate = (value: string | null | undefined): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (ISO_DATE_PATTERN.test(trimmed)) return isValidIsoDate(trimmed) ? trimmed : null;
  if (DISPLAY_DATE_PATTERN.test(trimmed)) {
    const iso = displayDateToIso(trimmed);
    return iso && isValidIsoDate(iso) ? iso : null;
  }
  return null;
};

const dateFromIsoParts = (value: string): { year: number; month: number; day: number } | null => {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match || !isValidIsoDate(value)) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
};

export const vietnamDateParts = (
  date: Date = new Date(),
): { year: number; month: number; day: number } => {
  const parts = readFormatterParts(vnDateFormatter, date);
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
};

export const vietnamDateTimeParts = (
  date: Date = new Date(),
): { year: number; month: number; day: number; hour: number; minute: number } => {
  const parts = readFormatterParts(vnDateTimeFormatter, date);
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
};

export const vietnamTodayIso = (now: Date = new Date()): string => {
  const { year, month, day } = vietnamDateParts(now);
  return `${year}-${pad2(month)}-${pad2(day)}`;
};

export const addDaysIso = (isoDate: string, days: number): string => {
  const parts = dateFromIsoParts(isoDate);
  if (!parts) return isoDate;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
};

export const shiftMonthsIso = (isoDate: string, months: number): string => {
  const parts = dateFromIsoParts(isoDate);
  if (!parts) return isoDate;
  const monthIndex = parts.year * 12 + (parts.month - 1) + months;
  const year = Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12 + 1;
  const day = Math.min(parts.day, daysInMonth(year, month));
  return `${year}-${pad2(month)}-${pad2(day)}`;
};

export const monthStartIso = (isoDate: string): string => {
  const parts = dateFromIsoParts(isoDate);
  if (!parts) return isoDate;
  return `${parts.year}-${pad2(parts.month)}-01`;
};

export const vietnamTomorrowIso = (now: Date = new Date()): string =>
  addDaysIso(vietnamTodayIso(now), 1);

export const getVietnamDefaultDateRange = (now: Date = new Date()): DateRange => ({
  from: vietnamTodayIso(now),
  to: vietnamTomorrowIso(now),
});

export const getVietnamDefaultDateTimeRange = (
  now: Date = new Date(),
): { from: string; to: string } => {
  const range = getVietnamDefaultDateRange(now);
  return { from: `${range.from}T00:00`, to: `${range.to}T00:00` };
};

export const isoDateToVietnamDate = (isoDate: string): Date | null => {
  const parts = dateFromIsoParts(isoDate);
  if (!parts) return null;
  return new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0, 0);
};

export const dateToIsoParts = (date: Date): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

export const vietnamTodayDate = (now: Date = new Date()): Date => {
  const date = vietnamTodayIso(now);
  return isoDateToVietnamDate(date) ?? new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

export const formatIsoDateDisplay = (isoDate: string): string => {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (!match) return "";
  return `${match[3]}/${match[2]}/${match[1]}`;
};

export const formatWallClockDisplay = (value: string): string => {
  const match = ISO_WALL_CLOCK_PATTERN.exec(value);
  if (!match) return "";
  return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}`;
};

export const displayDateToIso = (display: string): string | null => {
  const match = DISPLAY_DATE_PATTERN.exec(display);
  if (!match) return null;
  return `${match[3]}-${match[2]}-${match[1]}`;
};

export const displayDateTimeToWallClock = (display: string): string | null => {
  const match = DISPLAY_DATE_TIME_PATTERN.exec(display);
  if (!match) return null;
  return `${match[3]}-${match[2]}-${match[1]}T${match[4]}:${match[5]}`;
};

const normalizeIsoInputToDisplayDate = (raw: string): string | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!match) return null;
  return `${match[3]}/${match[2]}/${match[1]}`;
};

const normalizeIsoInputToDisplayDateTime = (raw: string): string | null => {
  const trimmed = raw.trim();
  const wall = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (wall) {
    return `${wall[3]}/${wall[2]}/${wall[1]} ${wall[4]}:${wall[5]}`;
  }
  const full = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2}))$/.exec(
    trimmed,
  );
  if (full) {
    const wallClock = utcIsoToVnWallClock(full[1]);
    return wallClock ? formatWallClockDisplay(wallClock) : null;
  }
  return null;
};

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

export const maskDateInput = (raw: string): string => {
  const isoDisplay = normalizeIsoInputToDisplayDate(raw);
  if (isoDisplay) return isoDisplay;
  const digits = digitsOnly(raw).slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

export const maskDateTimeInput = (raw: string): string => {
  const isoDisplay = normalizeIsoInputToDisplayDateTime(raw);
  if (isoDisplay) return isoDisplay;
  const digits = digitsOnly(raw).slice(0, 12);
  if (digits.length <= 8) return maskDateInput(digits);
  const datePart = maskDateInput(digits.slice(0, 8));
  const timeDigits = digits.slice(8);
  if (timeDigits.length <= 2) return `${datePart} ${timeDigits}`;
  return `${datePart} ${timeDigits.slice(0, 2)}:${timeDigits.slice(2, 4)}`;
};

export const maskTimeInput = (raw: string): string => {
  const digits = digitsOnly(raw).slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
};

export type DisplayValidation = {
  canonical: string | null;
  error: string | null;
  complete: boolean;
};

export const validateDisplayDate = (display: string): DisplayValidation => {
  const trimmed = display.trim();
  if (!trimmed) return { canonical: null, error: null, complete: true };
  if (trimmed.length < 10) {
    return { canonical: null, error: null, complete: false };
  }
  const iso = displayDateToIso(trimmed);
  if (!iso || !isValidIsoDate(iso)) {
    return { canonical: null, error: "Ngày không hợp lệ.", complete: true };
  }
  return { canonical: iso, error: null, complete: true };
};

export const validateDisplayDateTime = (display: string): DisplayValidation => {
  const trimmed = display.trim();
  if (!trimmed) return { canonical: null, error: null, complete: true };
  if (trimmed.length < 16) {
    return { canonical: null, error: null, complete: false };
  }
  const wallClock = displayDateTimeToWallClock(trimmed);
  if (!wallClock || !isValidWallClockDateTime(wallClock)) {
    return { canonical: null, error: "Ngày giờ không hợp lệ.", complete: true };
  }
  return { canonical: wallClock, error: null, complete: true };
};

export const validateDisplayValue = (
  display: string,
  mode: DateInputMode,
): DisplayValidation =>
  mode === "date" ? validateDisplayDate(display) : validateDisplayDateTime(display);

export const validateTimeDisplay = (display: string): string | null => {
  const trimmed = display.trim();
  if (!trimmed) return null;
  const match = TIME_PATTERN.exec(trimmed);
  if (!match) return "Giờ không hợp lệ.";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return "Giờ không hợp lệ.";
  return null;
};

const normalizeBound = (
  bound: string | undefined,
  mode: DateInputMode,
): string | null => {
  if (!bound) return null;
  if (mode === "date") return isValidIsoDate(bound) ? bound : null;
  if (isValidWallClockDateTime(bound)) return bound;
  if (isValidIsoDate(bound)) return bound;
  return null;
};

export const validateDateBounds = (
  canonical: string,
  mode: DateInputMode,
  min?: string,
  max?: string,
): string | null => {
  const normalizedMin = normalizeBound(min, mode);
  const normalizedMax = normalizeBound(max, mode);
  const compare = (bound: string) => {
    if (mode === "datetime" && bound.length === 10) {
      return canonical.slice(0, 10).localeCompare(bound) === 0
        ? 0
        : canonical.slice(0, 10).localeCompare(bound);
    }
    return canonical.localeCompare(bound);
  };
  if (normalizedMin) {
    const cmp = compare(normalizedMin);
    const equalSameDay = mode === "datetime" && normalizedMin.length === 10 && canonical.slice(0, 10) === normalizedMin;
    if (!equalSameDay && cmp < 0) {
      if (mode === "date") {
        return `Ngày phải từ ${formatIsoDateDisplay(normalizedMin)} trở về sau.`;
      }
      const display = normalizedMin.length === 10
        ? formatIsoDateDisplay(normalizedMin)
        : formatWallClockDisplay(normalizedMin);
      return `Thời điểm không được trước ${display}.`;
    }
  }
  if (normalizedMax) {
    const cmp = compare(normalizedMax);
    const equalSameDay = mode === "datetime" && normalizedMax.length === 10 && canonical.slice(0, 10) === normalizedMax;
    if (!equalSameDay && cmp > 0) {
      if (mode === "date") {
        return `Ngày phải từ ${formatIsoDateDisplay(normalizedMax)} trở về trước.`;
      }
      const display = normalizedMax.length === 10
        ? formatIsoDateDisplay(normalizedMax)
        : formatWallClockDisplay(normalizedMax);
      return `Thời điểm không được sau ${display}.`;
    }
  }
  return null;
};

export const vnWallClockToUtcIso = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (!match) return null;
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  if (!isValidIsoDate(date)) return null;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? "0");
  if (hour > 23 || minute > 59 || second > 59) return null;
  const utcMs =
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), hour, minute, second) -
    VIETNAM_UTC_OFFSET_MINUTES * 60_000;
  return new Date(utcMs).toISOString();
};

export const utcIsoToVnWallClock = (value: string | null | undefined): string => {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (isValidWallClockDateTime(trimmed)) return trimmed;
  if (isValidIsoDate(trimmed)) return `${trimmed}T00:00`;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return "";
  const parts = vietnamDateTimeParts(date);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}T${pad2(parts.hour)}:${pad2(parts.minute)}`;
};

export const formatVnDate = (value: string | Date | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (ISO_DATE_PATTERN.test(trimmed)) {
      return isValidIsoDate(trimmed) ? formatIsoDateDisplay(trimmed) : "—";
    }
    if (isValidWallClockDateTime(trimmed)) {
      return formatIsoDateDisplay(trimmed.slice(0, 10));
    }
    const date = new Date(trimmed);
    if (Number.isNaN(date.getTime())) return "—";
    const parts = vietnamDateParts(date);
    return `${pad2(parts.day)}/${pad2(parts.month)}/${parts.year}`;
  }
  if (Number.isNaN(value.getTime())) return "—";
  const parts = vietnamDateParts(value);
  return `${pad2(parts.day)}/${pad2(parts.month)}/${parts.year}`;
};

export const formatVnDateTime = (value: string | Date | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (isValidWallClockDateTime(trimmed)) return formatWallClockDisplay(trimmed);
    if (ISO_DATE_PATTERN.test(trimmed)) {
      return isValidIsoDate(trimmed) ? formatIsoDateDisplay(trimmed) : "—";
    }
    const date = new Date(trimmed);
    if (Number.isNaN(date.getTime())) return "—";
    const parts = vietnamDateTimeParts(date);
    return `${pad2(parts.day)}/${pad2(parts.month)}/${parts.year} ${pad2(parts.hour)}:${pad2(parts.minute)}`;
  }
  if (Number.isNaN(value.getTime())) return "—";
  const parts = vietnamDateTimeParts(value);
  return `${pad2(parts.day)}/${pad2(parts.month)}/${parts.year} ${pad2(parts.hour)}:${pad2(parts.minute)}`;
};

export const DATE_RANGE_PRESETS: ReadonlyArray<{ id: DateRangePresetId; label: string }> = [
  { id: "today", label: "Hôm nay" },
  { id: "yesterday", label: "Hôm qua" },
  { id: "7d", label: "7 ngày" },
  { id: "30d", label: "30 ngày" },
  { id: "month", label: "Tháng này" },
];

export const getDateRangePreset = (
  preset: DateRangePresetId,
  now: Date = new Date(),
): DateRange => {
  const today = vietnamTodayIso(now);
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const yesterday = addDaysIso(today, -1);
      return { from: yesterday, to: yesterday };
    }
    case "7d":
      return { from: addDaysIso(today, -6), to: today };
    case "30d":
      return { from: addDaysIso(today, -29), to: today };
    case "month":
      return { from: monthStartIso(today), to: today };
  }
};

export type ReportPreset = "30d" | "90d" | "12m" | "custom" | "all";

export const reportRangeParamsForPreset = (
  preset: ReportPreset,
  customFrom: string,
  customTo: string,
  now: Date = new Date(),
): Record<string, string> => {
  if (preset === "all") return { all_time: "1" };
  if (preset === "custom") {
    const params: Record<string, string> = {};
    if (customFrom) params.from = customFrom;
    if (customTo) params.to = customTo;
    return params;
  }
  const today = vietnamTodayIso(now);
  let start = today;
  if (preset === "30d") start = addDaysIso(today, -30);
  else if (preset === "90d") start = addDaysIso(today, -90);
  else start = shiftMonthsIso(today, -12);
  return { from: start, to: today };
};

export const readExplicitUrlDateRange = (
  search?: string,
): { from: string | null; to: string | null; hasAny: boolean } => {
  let query = search;
  if (query === undefined) {
    query = typeof window !== "undefined" ? window.location.search : "";
  }
  const params = new URLSearchParams(query);
  const from = normalizeIsoDate(params.get("from"));
  const to = normalizeIsoDate(params.get("to"));
  return { from, to, hasAny: Boolean(from || to) };
};
