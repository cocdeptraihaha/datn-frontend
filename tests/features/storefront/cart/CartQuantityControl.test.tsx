import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CartQuantityControl from "@/features/storefront/cart/CartQuantityControl";

afterEach(cleanup);

describe("CartQuantityControl", () => {
  it("renders page-variant controls and calls handlers", () => {
    const onDecrement = vi.fn();
    const onIncrement = vi.fn();
    render(
      <CartQuantityControl
        variant="page"
        quantity={1}
        stockLimit={5}
        pending={false}
        blocked={false}
        onDecrement={onDecrement}
        onIncrement={onIncrement}
      />,
    );

    const decrement = screen.getByRole("button", { name: "Giảm số lượng" });
    const increment = screen.getByRole("button", { name: "Tăng số lượng" });
    expect(decrement.className).toContain("p-2");
    expect(decrement.parentElement?.className).toContain("rounded-xl");
    expect(decrement.parentElement?.className).toContain("border-tenant-foreground/10");
    expect((decrement as HTMLButtonElement).disabled).toBe(true);
    expect(increment.className).toContain("max-sm:min-h-11");

    fireEvent.click(increment);
    expect(onIncrement).toHaveBeenCalledTimes(1);
    expect(onDecrement).not.toHaveBeenCalled();
  });

  it("renders drawer-variant controls and disables both while pending or blocked", () => {
    const { rerender } = render(
      <CartQuantityControl
        variant="drawer"
        quantity={2}
        stockLimit={5}
        pending={false}
        blocked={false}
        onDecrement={vi.fn()}
        onIncrement={vi.fn()}
      />,
    );

    const decrement = screen.getByRole("button", { name: "Giảm số lượng" });
    expect(decrement.className).toContain("p-1.5");
    expect(decrement.parentElement?.className).toContain("rounded-lg");
    expect(decrement.parentElement?.className).toContain("border-tenant-foreground/10");
    expect((decrement as HTMLButtonElement).disabled).toBe(false);

    rerender(
      <CartQuantityControl
        variant="drawer"
        quantity={2}
        stockLimit={5}
        pending={true}
        blocked={false}
        onDecrement={vi.fn()}
        onIncrement={vi.fn()}
      />,
    );

    expect((screen.getByRole("button", { name: "Giảm số lượng" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("does not offer increments at the exact limit or when stock is unknown", () => {
    const onIncrement = vi.fn();
    const props = { variant: "page" as const, quantity: 2, pending: false, blocked: false, onDecrement: vi.fn(), onIncrement };
    const view = render(<CartQuantityControl {...props} stockLimit={2} />);
    const increment = screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement;
    expect(increment.disabled).toBe(true);
    view.rerender(<CartQuantityControl {...props} stockLimit={null} />);
    expect(increment.disabled).toBe(true);
    fireEvent.click(increment);
    expect(onIncrement).not.toHaveBeenCalled();
  });
});
