import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CheckoutSummarySection from "@/features/checkout/CheckoutSummarySection";

vi.mock("next/image", () => ({ default: () => null }));

afterEach(cleanup);

describe("CheckoutSummarySection", () => {
  it("labels the coupon input and keeps change and apply behavior", () => {
    const onCouponChange = vi.fn();
    const onApplyCoupon = vi.fn();

    render(
      <CheckoutSummarySection
        items={[]}
        syncing={false}
        subtotal={120000}
        total={120000}
        activeQuote={null}
        activeQuoteError={null}
        repriceNotice={null}
        formError={null}
        salesBlocked={false}
        submitting={false}
        quotePending={false}
        couponCode="SAVE10"
        onCouponChange={onCouponChange}
        onApplyCoupon={onApplyCoupon}
      />,
    );

    const coupon = screen.getByLabelText("Mã giảm giá") as HTMLInputElement;
    expect(coupon.value).toBe("SAVE10");
    expect(coupon.getAttribute("placeholder")).toBe("VD: SAVE10");
    expect(screen.getByPlaceholderText("VD: SAVE10")).toBe(coupon);

    fireEvent.change(coupon, { target: { value: "NEW10" } });
    expect(onCouponChange).toHaveBeenCalledWith("NEW10");

    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    expect(onApplyCoupon).toHaveBeenCalledTimes(1);
  });

  it("shows a handled quote error once and disables Apply while pending", () => {
    render(
      <CheckoutSummarySection
        items={[]}
        syncing={false}
        subtotal={120000}
        total={120000}
        activeQuote={null}
        activeQuoteError="Mã giảm giá không hợp lệ."
        repriceNotice={null}
        formError={null}
        salesBlocked={false}
        submitting={false}
        quotePending
        couponCode=""
        onCouponChange={vi.fn()}
        onApplyCoupon={vi.fn()}
      />,
    );

    expect(screen.getAllByText("Mã giảm giá không hợp lệ.")).toHaveLength(1);
    const apply = screen.getByRole("button", {
      name: "Áp dụng",
    }) as HTMLButtonElement;
    expect(apply.disabled).toBe(true);
  });
});
