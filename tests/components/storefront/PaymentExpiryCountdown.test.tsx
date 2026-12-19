import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PaymentExpiryCountdown,
  formatRemainingTime,
} from "@/components/storefront/PaymentExpiryCountdown";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PaymentExpiryCountdown", () => {
  it("formats remaining time as minutes and seconds", () => {
    expect(formatRemainingTime(0)).toBe("00:00");
    expect(formatRemainingTime(61_000)).toBe("01:01");
    expect(formatRemainingTime(900_000)).toBe("15:00");
  });

  it("ticks down every second and reports expiry once", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T10:00:00Z"));

    const onExpire = vi.fn();
    render(
      <PaymentExpiryCountdown
        expiresAt="2026-12-18T10:00:10Z"
        onExpire={onExpire}
      />,
    );

    expect(screen.getByRole("timer").textContent).toContain("00:10");

    act(() => {
      vi.advanceTimersByTime(3_000);
    });
    expect(screen.getByRole("timer").textContent).toContain("00:07");
    expect(onExpire).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(7_000);
    });
    expect(screen.getByRole("timer").textContent).toContain(
      "Đã hết thời gian thanh toán",
    );
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("reports expiry immediately when expires_at is already past", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T10:00:00Z"));

    const onExpire = vi.fn();
    render(
      <PaymentExpiryCountdown
        expiresAt="2026-12-18T09:59:00Z"
        onExpire={onExpire}
      />,
    );

    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("timer").textContent).toContain(
      "Đã hết thời gian thanh toán",
    );
  });
});
