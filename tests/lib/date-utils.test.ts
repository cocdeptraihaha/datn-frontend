import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  formatVnDate,
  formatVnDateTime,
  getDateRangePreset,
  maskDateInput,
  maskDateTimeInput,
  maskTimeInput,
  monthStartIso,
  readExplicitUrlDateRange,
  reportRangeParamsForPreset,
  shiftMonthsIso,
  utcIsoToVnWallClock,
  validateDateBounds,
  validateDisplayDate,
  validateDisplayDateTime,
  validateTimeDisplay,
  vietnamTodayIso,
  vietnamTomorrowIso,
  vnWallClockToUtcIso,
} from "@/lib/date-utils";

describe("Vietnam time zone boundaries", () => {
  it("computes today and tomorrow in Asia/Ho_Chi_Minh around midnight", () => {
    expect(vietnamTodayIso(new Date("2026-12-21T16:59:59Z"))).toBe("2026-12-21");
    expect(vietnamTomorrowIso(new Date("2026-12-21T16:59:59Z"))).toBe("2026-12-22");
    expect(vietnamTodayIso(new Date("2026-12-21T17:00:00Z"))).toBe("2026-12-22");
    expect(vietnamTomorrowIso(new Date("2026-12-21T17:00:00Z"))).toBe("2026-12-23");
    expect(vietnamTodayIso(new Date("2026-12-22T00:30:00Z"))).toBe("2026-12-22");
  });

  it("converts VN wall clock timestamps to UTC ISO and back independently of device TZ", () => {
    expect(vnWallClockToUtcIso("2026-12-22T00:30")).toBe("2026-12-21T17:30:00.000Z");
    expect(vnWallClockToUtcIso("2026-12-22T08:05")).toBe("2026-12-22T01:05:00.000Z");
    expect(utcIsoToVnWallClock("2026-12-21T17:30:00.000Z")).toBe("2026-12-22T00:30");
    expect(utcIsoToVnWallClock("2026-01-01T00:00:00.000Z")).toBe("2026-01-01T07:00");
    expect(formatVnDateTime("2026-12-21T17:30:00.000Z")).toBe("22/12/2026 00:30");
    expect(formatVnDate("2026-12-21T17:30:00.000Z")).toBe("22/12/2026");
  });
});

describe("calendar validation", () => {
  it("accepts leap dates and rejects impossible dates", () => {
    expect(validateDisplayDate("29/02/2024")).toEqual({ canonical: "2024-02-29", error: null, complete: true });
    expect(validateDisplayDate("29/02/2025").error).toBe("Ngày không hợp lệ.");
    expect(validateDisplayDate("31/02/2026").error).toBe("Ngày không hợp lệ.");
    expect(validateDisplayDate("31/04/2026").error).toBe("Ngày không hợp lệ.");
    expect(validateDisplayDate("31/12/2026")).toEqual({ canonical: "2026-12-31", error: null, complete: true });
    expect(validateDisplayDate("").canonical).toBeNull();
    expect(validateDisplayDate("22/12").complete).toBe(false);
  });

  it("validates HH:mm for datetime values", () => {
    expect(validateDisplayDateTime("22/12/2026 08:30")).toEqual({
      canonical: "2026-12-22T08:30",
      error: null,
      complete: true,
    });
    expect(validateDisplayDateTime("29/02/2025 08:30").error).toBe("Ngày giờ không hợp lệ.");
    expect(validateDisplayDateTime("22/12/2026 24:00").error).toBe("Ngày giờ không hợp lệ.");
    expect(validateDisplayDateTime("22/12/2026 08:60").error).toBe("Ngày giờ không hợp lệ.");
    expect(validateTimeDisplay("23:59")).toBeNull();
    expect(validateTimeDisplay("24:00")).toBe("Giờ không hợp lệ.");
  });

  it("validates min and max bounds", () => {
    expect(validateDateBounds("2026-12-09", "date", "2026-12-10")).toBe(
      "Ngày phải từ 10/12/2026 trở về sau.",
    );
    expect(validateDateBounds("2026-12-21", "date", undefined, "2026-12-20")).toBe(
      "Ngày phải từ 20/12/2026 trở về trước.",
    );
    expect(validateDateBounds("2026-12-10", "date", "2026-12-10", "2026-12-20")).toBeNull();
    expect(
      validateDateBounds("2026-12-22T08:00", "datetime", "2026-12-22T09:00"),
    ).toBe("Thời điểm không được trước 22/12/2026 09:00.");
  });
});

describe("masked typing", () => {
  it("auto-inserts slashes and colons and accepts pasted ISO values", () => {
    expect(maskDateInput("22122026")).toBe("22/12/2026");
    expect(maskDateInput("2212")).toBe("22/12");
    expect(maskDateInput("2026-12-22")).toBe("22/12/2026");
    expect(maskDateTimeInput("221220260830")).toBe("22/12/2026 08:30");
    expect(maskDateTimeInput("2026-12-22T08:30")).toBe("22/12/2026 08:30");
    expect(maskDateTimeInput("2026-12-22T01:30:00.000Z")).toBe("22/12/2026 08:30");
    expect(maskTimeInput("0830")).toBe("08:30");
  });
});

describe("month and year arithmetic", () => {
  it("handles leap years and year boundaries", () => {
    expect(addDaysIso("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDaysIso("2024-02-29", 1)).toBe("2024-03-01");
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftMonthsIso("2026-01-31", 1)).toBe("2026-02-28");
    expect(shiftMonthsIso("2024-02-29", -12)).toBe("2023-02-28");
    expect(shiftMonthsIso("2026-12-22", -12)).toBe("2025-12-22");
    expect(monthStartIso("2026-12-22")).toBe("2026-12-01");
  });
});

describe("shared report ranges", () => {
  const now = new Date("2026-12-21T17:30:00Z");

  it("builds quick presets in Vietnam dates", () => {
    expect(getDateRangePreset("today", now)).toEqual({ from: "2026-12-22", to: "2026-12-22" });
    expect(getDateRangePreset("yesterday", now)).toEqual({ from: "2026-12-21", to: "2026-12-21" });
    expect(getDateRangePreset("7d", now)).toEqual({ from: "2026-12-16", to: "2026-12-22" });
    expect(getDateRangePreset("30d", now)).toEqual({ from: "2026-11-23", to: "2026-12-22" });
    expect(getDateRangePreset("month", now)).toEqual({ from: "2026-12-01", to: "2026-12-22" });
  });

  it("preserves non-custom report preset params and reads explicit URL dates", () => {
    expect(reportRangeParamsForPreset("30d", "", "", now)).toEqual({
      from: "2026-11-22",
      to: "2026-12-22",
    });
    expect(reportRangeParamsForPreset("90d", "", "", now)).toEqual({
      from: "2026-09-23",
      to: "2026-12-22",
    });
    expect(reportRangeParamsForPreset("12m", "", "", now)).toEqual({
      from: "2025-12-22",
      to: "2026-12-22",
    });
    expect(reportRangeParamsForPreset("all", "", "", now)).toEqual({ all_time: "1" });
    expect(reportRangeParamsForPreset("custom", "2026-12-01", "2026-12-05", now)).toEqual({
      from: "2026-12-01",
      to: "2026-12-05",
    });
    expect(readExplicitUrlDateRange("?from=2026-12-01&to=2026-12-05")).toEqual({
      from: "2026-12-01",
      to: "2026-12-05",
      hasAny: true,
    });
    expect(readExplicitUrlDateRange("?from=2026-02-31")).toEqual({
      from: null,
      to: null,
      hasAny: false,
    });
  });
});
