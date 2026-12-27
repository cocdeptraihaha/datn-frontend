import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { PaginationControls, pageWindow } from "@/components/ui/PaginationControls";
import { TablePagination } from "@/components/admin/TablePagination";
import { SaPagination } from "@/components/superadmin/ui";

afterEach(cleanup);

describe("page window", () => {
  it("includes first, last and neighboring pages with noninteractive gaps", () => {
    expect(pageWindow(1, 10)).toEqual([1, 2, 3, "gap", 10]);
    expect(pageWindow(6, 10)).toEqual([1, "gap", 5, 6, 7, "gap", 10]);
    expect(pageWindow(10, 10)).toEqual([1, "gap", 8, 9, 10]);
    expect(pageWindow(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(1, 0)).toEqual([]);
    expect(pageWindow(5000, 1_000_000).length).toBeLessThanOrEqual(7);
  });
});

describe("shared pagination controls", () => {
  it("announces the current page and provides labeled icon and number buttons", () => {
    const change = vi.fn();
    render(<PaginationControls page={10} lastPage={99} onPageChange={change} label="Phân trang sản phẩm" />);
    const nav = within(screen.getByRole("navigation", { name: "Phân trang sản phẩm" }));
    expect(nav.getAllByText("…")).toHaveLength(2);
    const actions = [["Trang đầu", 1], ["Trang trước", 9], ["Trang sau", 11], ["Trang cuối", 99]] as const;
    for (const [name, page] of actions) {
      const button = nav.getByRole("button", { name });
      expect(button.title).toBe(name);
      expect(button.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
      fireEvent.click(button);
      expect(change).toHaveBeenLastCalledWith(page);
    }
    const current = nav.getByRole("button", { name: "Trang 10" });
    expect(current.getAttribute("aria-current")).toBe("page");
    fireEvent.click(current);
    expect(change).toHaveBeenCalledTimes(4);
    fireEvent.click(nav.getByRole("button", { name: "Trang 11" }));
    expect(change).toHaveBeenLastCalledWith(11);
  });

  it("disables out-of-bounds requests and all actions during loading", () => {
    const change = vi.fn();
    const { rerender } = render(<PaginationControls page={1} lastPage={3} onPageChange={change} />);
    const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
    expect(button("Trang đầu").disabled).toBe(true);
    expect(button("Trang trước").disabled).toBe(true);
    rerender(<PaginationControls page={3} lastPage={3} onPageChange={change} />);
    expect(button("Trang sau").disabled).toBe(true);
    expect(button("Trang cuối").disabled).toBe(true);
    rerender(<PaginationControls page={2} lastPage={3} busy onPageChange={change} />);
    expect(screen.getByRole("navigation").getAttribute("aria-busy")).toBe("true");
    for (const candidate of screen.getAllByRole("button")) {
      expect((candidate as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(candidate);
    }
    expect(change).not.toHaveBeenCalled();
  });

  it.each([TablePagination, SaPagination])("keeps list summaries without redundant navigation on a single page", (Wrapper) => {
    render(<Wrapper page={1} lastPage={1} total={0} perPage={10} onPageChange={vi.fn()} itemLabel="hóa đơn" />);
    expect(screen.getByText("Không có hóa đơn nào")).toBeTruthy();
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
