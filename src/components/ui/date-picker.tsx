"use client";

import * as React from "react";
import { CalendarDays, X } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  dateToIsoParts,
  formatIsoDateDisplay,
  formatWallClockDisplay,
  isValidIsoDate,
  isoDateToVietnamDate,
  maskDateInput,
  maskDateTimeInput,
  maskTimeInput,
  validateDateBounds,
  validateDisplayValue,
  validateTimeDisplay,
  vietnamTodayDate,
  vietnamTodayIso,
  type DateInputMode,
} from "@/lib/date-utils";

export type DatePickerTone = "admin" | "superadmin";

export type DatePickerProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  mode?: DateInputMode;
  min?: string;
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  error?: string;
  errorId?: string;
  tone?: DatePickerTone;
  onInvalidChange?: (invalid: boolean) => void;
  onBlur?: () => void;
  name?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
};

type MonthState = Date;

const canonicalToDisplay = (value: string, mode: DateInputMode): string => {
  if (!value) return "";
  const trimmed = value.trim();
  if (mode === "date") {
    return isValidIsoDate(trimmed) ? formatIsoDateDisplay(trimmed) : "";
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return formatWallClockDisplay(trimmed);
  }
  return "";
};

const extractTime = (value: string): string => {
  const match = /T(\d{2}:\d{2})$/.exec(value);
  return match && !validateTimeDisplay(match[1]) ? match[1] : "";
};

const extractDateIso = (value: string, mode: DateInputMode): string => {
  if (!value) return "";
  if (mode === "date") return isValidIsoDate(value) ? value : "";
  const date = value.slice(0, 10);
  return isValidIsoDate(date) ? date : "";
};

const dateForMonth = (year: number, monthIndex: number): Date =>
  new Date(year, monthIndex, 1, 12, 0, 0, 0);

const dateIsoOrToday = (isoDate: string): Date => {
  if (isoDate && isValidIsoDate(isoDate)) {
    const parsed = isoDateToVietnamDate(isoDate);
    if (parsed) return parsed;
  }
  return vietnamTodayDate();
};

const findThemePortalContainer = (element: HTMLElement | null): HTMLElement | null => {
  if (!element || typeof window === "undefined") return null;
  let node: HTMLElement | null = element.parentElement;
  while (node && node !== document.body) {
    try {
      const style = window.getComputedStyle(node);
      if (style.getPropertyValue("--sa-panel").trim() !== "") return node;
    } catch {
    }
    node = node.parentElement;
  }
  return null;
};

export function DatePicker({
  id,
  value,
  onChange,
  mode = "date",
  min,
  max,
  placeholder,
  disabled = false,
  required = false,
  className,
  error,
  errorId,
  tone = "admin",
  onInvalidChange,
  onBlur,
  name,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
}: DatePickerProps) {
  const resolvedErrorId = errorId ?? `${id}-error`;
  const [open, setOpen] = React.useState(false);
  const [draftText, setDraftText] = React.useState<string | null>(null);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [showError, setShowError] = React.useState(false);
  const [invalid, setInvalid] = React.useState(false);
  const [timeDraft, setTimeDraft] = React.useState<string | null>(null);
  const [timeError, setTimeError] = React.useState<string | null>(null);
  const [month, setMonth] = React.useState<MonthState>(() =>
    dateIsoOrToday(extractDateIso(value, mode)),
  );
  const [portalContainer, setPortalContainer] = React.useState<HTMLElement | null>(null);
  const [prevValue, setPrevValue] = React.useState(value);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const onInvalidChangeRef = React.useRef(onInvalidChange);

  if (prevValue !== value) {
    setPrevValue(value);
    setDraftText(null);
    setLocalError(null);
    setShowError(false);
    setInvalid(false);
    setTimeDraft(null);
    setTimeError(null);
  }

  React.useEffect(() => {
    onInvalidChangeRef.current = onInvalidChange;
  }, [onInvalidChange]);

  React.useEffect(() => {
    onInvalidChangeRef.current?.(invalid);
  }, [invalid]);

  const text = draftText ?? canonicalToDisplay(value, mode);
  const timeText = timeDraft ?? (extractTime(value) || "00:00");

  const selectedDate = React.useMemo(() => {
    const isoDate = extractDateIso(value, mode);
    return isoDate ? isoDateToVietnamDate(isoDate) ?? undefined : undefined;
  }, [value, mode]);

  const boundsDate = React.useMemo(() => {
    const minIso = min ? (mode === "datetime" ? min.slice(0, 10) : min) : "";
    const maxIso = max ? (mode === "datetime" ? max.slice(0, 10) : max) : "";
    const base = dateIsoOrToday(vietnamTodayIso());
    const startMonth = isValidIsoDate(minIso)
      ? dateForMonth(Number(minIso.slice(0, 4)), Number(minIso.slice(5, 7)) - 1)
      : dateForMonth(base.getFullYear() - 100, 0);
    const endMonth = isValidIsoDate(maxIso)
      ? dateForMonth(Number(maxIso.slice(0, 4)), Number(maxIso.slice(5, 7)) - 1)
      : dateForMonth(base.getFullYear() + 20, 11);
    return { startMonth, endMonth };
  }, [min, max, mode]);

  const isDayDisabled = React.useCallback(
    (date: Date) => {
      const iso = dateToIsoParts(date);
      const minIso = min ? (mode === "datetime" ? min.slice(0, 10) : min) : "";
      const maxIso = max ? (mode === "datetime" ? max.slice(0, 10) : max) : "";
      if (isValidIsoDate(minIso) && iso < minIso) return true;
      if (isValidIsoDate(maxIso) && iso > maxIso) return true;
      return false;
    },
    [min, max, mode],
  );

  const handleOpenChange = (next: boolean) => {
    if (disabled) return;
    setOpen(next);
    if (next) {
      setMonth(dateIsoOrToday(extractDateIso(value, mode)));
      setPortalContainer(findThemePortalContainer(triggerRef.current));
    }
  };

  const commitCanonical = (canonical: string) => {
    setDraftText(null);
    setLocalError(null);
    setShowError(false);
    setInvalid(false);
    setTimeDraft(null);
    setTimeError(null);
    onChange(canonical);
  };

  const clearValue = () => {
    setDraftText(null);
    setLocalError(null);
    setShowError(false);
    setInvalid(false);
    setTimeDraft(null);
    setTimeError(null);
    if (value !== "") onChange("");
  };

  const applyText = (raw: string, options?: { blur?: boolean }) => {
    const masked = mode === "date" ? maskDateInput(raw) : maskDateTimeInput(raw);
    if (!masked.trim()) {
      clearValue();
      return;
    }

    setDraftText(masked);
    const validation = validateDisplayValue(masked, mode);
    if (!validation.canonical) {
      setInvalid(true);
      if (validation.error) {
        setLocalError(validation.error);
        setShowError(true);
      } else if (options?.blur) {
        setLocalError(mode === "date" ? "Ngày không hợp lệ." : "Ngày giờ không hợp lệ.");
        setShowError(true);
      } else {
        setLocalError(null);
        setShowError(false);
      }
      return;
    }

    const boundsError = validateDateBounds(validation.canonical, mode, min, max);
    if (boundsError) {
      setLocalError(boundsError);
      setShowError(true);
      setInvalid(true);
      return;
    }

    commitCanonical(validation.canonical);
  };

  const handleTimeChange = (raw: string) => {
    const masked = maskTimeInput(raw);
    setTimeDraft(masked);
    if (masked.length < 4) {
      setInvalid(true);
      setTimeError(null);
      return;
    }
    const fullError = validateTimeDisplay(masked);
    setTimeError(fullError);
    if (fullError) {
      setInvalid(true);
      return;
    }
    const isoDate = extractDateIso(value, mode);
    if (!isoDate) {
      setInvalid(false);
      return;
    }
    const canonical = `${isoDate}T${masked}`;
    const boundsError = validateDateBounds(canonical, mode, min, max);
    if (boundsError) {
      setLocalError(boundsError);
      setShowError(true);
      setInvalid(true);
      return;
    }
    commitCanonical(canonical);
  };

  const handleSelectDay = (date: Date | undefined) => {
    if (!date) return;
    const iso = dateToIsoParts(date);
    if (mode === "date") {
      const boundsError = validateDateBounds(iso, mode, min, max);
      if (boundsError) {
        setLocalError(boundsError);
        setShowError(true);
        setInvalid(true);
        return;
      }
      commitCanonical(iso);
      setOpen(false);
      return;
    }
    const time = validateTimeDisplay(timeText) ? "00:00" : timeText;
    const canonical = `${iso}T${time}`;
    const boundsError = validateDateBounds(canonical, mode, min, max);
    if (boundsError) {
      setLocalError(boundsError);
      setShowError(true);
      setInvalid(true);
      return;
    }
    commitCanonical(canonical);
  };

  const displayError = error || (showError ? localError : null);
  const hasError = Boolean(displayError);
  const describedBy =
    [ariaDescribedBy, hasError ? resolvedErrorId : undefined].filter(Boolean).join(" ") ||
    undefined;
  const canClear = Boolean(text || value) && !disabled;
  const inputPlaceholder = placeholder ?? (mode === "date" ? "dd/mm/yyyy" : "dd/mm/yyyy HH:mm");

  const inputClass =
    tone === "superadmin"
      ? cn(
          "min-h-11 w-full rounded-lg border bg-[var(--sa-panel-raised)] px-3 pr-[4.5rem] text-sm text-[var(--sa-text)] placeholder:text-[var(--sa-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sa-bg)] disabled:cursor-not-allowed disabled:opacity-60",
          hasError ? "border-[var(--sa-danger)]" : "border-[var(--sa-border)]",
        )
      : cn(
          "h-10 w-full rounded-lg border bg-[var(--app-card)] px-3 pr-[4.5rem] text-sm text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-canvas)] disabled:cursor-not-allowed disabled:opacity-50",
          hasError ? "border-[var(--app-danger)]" : "border-[var(--app-border)]",
        );

  const iconButtonClass =
    tone === "superadmin"
      ? "inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--sa-muted)] hover:bg-[var(--sa-panel)] hover:text-[var(--sa-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)]"
      : "inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] hover:text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]";

  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={handleOpenChange} modal={false}>
        <input
          id={id}
          name={name}
          type="text"
          value={text}
          placeholder={inputPlaceholder}
          disabled={disabled}
          required={required}
          autoComplete="off"
          inputMode="numeric"
          aria-label={ariaLabel}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy}
          aria-haspopup="dialog"
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || (event.altKey && event.key === "ArrowDown")) {
              event.preventDefault();
              handleOpenChange(true);
            } else if (event.key === "Escape" && open) {
              event.preventDefault();
              handleOpenChange(false);
            }
          }}
          onChange={(event) => applyText(event.target.value)}
          onBlur={() => {
            if (text.trim()) applyText(text, { blur: true });
            onBlur?.();
          }}
          className={inputClass}
        />
        <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
          {canClear ? (
            <button
              type="button"
              aria-label={mode === "date" ? "Xóa ngày" : "Xóa ngày giờ"}
              title={mode === "date" ? "Xóa ngày" : "Xóa ngày giờ"}
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearValue}
              className={iconButtonClass}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
          <PopoverTrigger asChild>
            <button
              ref={triggerRef}
              type="button"
              aria-label={mode === "date" ? "Mở lịch chọn ngày" : "Mở lịch chọn ngày giờ"}
              title={mode === "date" ? "Mở lịch chọn ngày" : "Mở lịch chọn ngày giờ"}
              disabled={disabled}
              className={iconButtonClass}
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </button>
          </PopoverTrigger>
        </div>
        <PopoverContent
          container={portalContainer}
          aria-label={mode === "date" ? "Chọn ngày" : "Chọn ngày giờ"}
          style={
            tone === "superadmin"
              ? ({
                  "--app-primary": "var(--sa-accent, var(--app-primary))",
                  "--app-primary-hover": "var(--sa-accent-strong, var(--app-primary-hover))",
                  "--app-primary-foreground": "var(--sa-on-accent, var(--app-primary-foreground))",
                  "--app-focus": "var(--sa-accent, var(--app-focus))",
                  "--app-danger": "var(--sa-danger, var(--app-danger))",
                } as React.CSSProperties)
              : undefined
          }
          onEscapeKeyDown={(event) => {
            event.stopPropagation();
          }}
        >
          <Calendar
            mode="single"
            selected={selectedDate}
            month={month}
            onMonthChange={setMonth}
            onSelect={handleSelectDay}
            startMonth={boundsDate.startMonth}
            endMonth={boundsDate.endMonth}
            today={vietnamTodayDate()}
            disabled={isDayDisabled}
            aria-label={mode === "date" ? "Lịch chọn ngày" : "Lịch chọn ngày giờ"}
          />
          {mode === "datetime" ? (
            <div className="mt-1 border-t border-[var(--app-border)] p-2">
              <label
                htmlFor={`${id}-time`}
                className="block text-xs font-medium text-[var(--app-muted-foreground)]"
              >
                Giờ (HH:mm)
              </label>
              <input
                id={`${id}-time`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={timeText}
                placeholder="HH:mm"
                aria-invalid={timeError ? true : undefined}
                onChange={(event) => handleTimeChange(event.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 text-sm text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              />
              {timeError ? (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--app-danger)]">
                  {timeError}
                </p>
              ) : null}
            </div>
          ) : null}
        </PopoverContent>
      </Popover>
      {displayError ? (
        <p
          id={resolvedErrorId}
          role="alert"
          className={cn(
            "mt-1 text-xs font-medium",
            tone === "superadmin" ? "text-[var(--sa-danger)]" : "text-[var(--app-danger)]",
          )}
        >
          {displayError}
        </p>
      ) : null}
    </div>
  );
}

export default DatePicker;
