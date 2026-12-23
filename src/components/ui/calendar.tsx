"use client";

import { Animation, DayFlag, DayPicker, SelectionState, UI, type ClassNames, type DayPickerProps } from "react-day-picker";
import { vi } from "react-day-picker/locale/vi";

import { cn } from "@/lib/utils";

const calendarClassNames: ClassNames = {
  [UI.Root]: "relative p-2 select-none",
  [UI.Chevron]: "h-3.5 w-3.5 fill-current text-[var(--app-muted-foreground)]",
  [UI.Day]:
    "relative h-9 w-9 p-0.5 text-center text-sm [&>button]:mx-auto",
  [UI.DayButton]:
    "inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm text-[var(--app-popover-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-popover)]",
  [UI.CaptionLabel]:
    "inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-[var(--app-popover-foreground)]",
  [UI.Dropdowns]: "flex items-center gap-1",
  [UI.Dropdown]:
    "absolute inset-0 z-[2] h-full w-full cursor-pointer opacity-0",
  [UI.DropdownRoot]:
    "relative inline-flex items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2 py-1 text-sm text-[var(--app-popover-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-within:ring-2 focus-within:ring-[var(--app-focus)]",
  [UI.Footer]: "pt-1 text-center text-xs text-[var(--app-muted-foreground)]",
  [UI.MonthGrid]: "w-[252px] table-fixed border-collapse",
  [UI.MonthCaption]: "flex h-9 items-center pr-[4.5rem]",
  [UI.MonthsDropdown]: "",
  [UI.Month]: "relative space-y-1",
  [UI.Months]: "relative flex flex-col gap-2",
  [UI.Nav]: "absolute right-0 top-0 z-[1] flex h-9 items-center gap-1",
  [UI.NextMonthButton]:
    "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-popover-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-40",
  [UI.PreviousMonthButton]:
    "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-popover-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-40",
  [UI.Week]: "",
  [UI.Weeks]: "",
  [UI.Weekday]:
    "h-8 w-9 whitespace-nowrap text-center text-xs font-medium text-[var(--app-muted-foreground)]",
  [UI.Weekdays]: "",
  [UI.WeekNumber]: "h-9 w-9 text-center text-xs text-[var(--app-muted-foreground)]",
  [UI.WeekNumberHeader]: "h-8 w-9 text-center text-xs text-[var(--app-muted-foreground)]",
  [UI.YearsDropdown]: "",
  [SelectionState.selected]:
    "[&>button]:bg-[var(--app-primary)] [&>button]:font-semibold [&>button]:text-[var(--app-primary-foreground)] [&>button]:hover:bg-[var(--app-primary-hover)]",
  [SelectionState.range_start]:
    "[&>button]:bg-[var(--app-primary)] [&>button]:text-[var(--app-primary-foreground)]",
  [SelectionState.range_middle]:
    "[&>button]:rounded-none [&>button]:bg-[var(--app-accent)] [&>button]:text-[var(--app-accent-foreground)]",
  [SelectionState.range_end]:
    "[&>button]:bg-[var(--app-primary)] [&>button]:text-[var(--app-primary-foreground)]",
  [DayFlag.disabled]: "pointer-events-none opacity-40",
  [DayFlag.hidden]: "invisible",
  [DayFlag.outside]: "opacity-50",
  [DayFlag.focused]: "",
  [DayFlag.today]:
    "[&>button]:ring-1 [&>button]:ring-inset [&>button]:ring-[var(--app-primary)] [&>button]:font-semibold",
  [Animation.weeks_before_enter]: "",
  [Animation.weeks_before_exit]: "",
  [Animation.weeks_after_enter]: "",
  [Animation.weeks_after_exit]: "",
  [Animation.caption_after_enter]: "",
  [Animation.caption_after_exit]: "",
  [Animation.caption_before_enter]: "",
  [Animation.caption_before_exit]: "",
};

const WEEKDAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

const formatMonthDropdown = (date: Date) => `Tháng ${date.getMonth() + 1}`;

export type CalendarProps = DayPickerProps;

const Calendar = ({
  className,
  classNames,
  formatters,
  weekStartsOn = 1,
  captionLayout = "dropdown",
  navLayout = "after",
  showOutsideDays = true,
  ...props
}: CalendarProps) => {
  return (
    <DayPicker
      lang="vi"
      locale={vi}
      weekStartsOn={weekStartsOn}
      captionLayout={captionLayout}
      navLayout={navLayout}
      showOutsideDays={showOutsideDays}
      className={cn(calendarClassNames[UI.Root], className)}
      classNames={{ ...calendarClassNames, ...classNames }}
      formatters={{
        formatMonthDropdown,
        formatWeekdayName: (date) => WEEKDAY_LABELS[date.getDay()] ?? "",
        ...formatters,
      }}
      {...props}
    />
  );
};
Calendar.displayName = "Calendar";

export { Calendar, calendarClassNames };
