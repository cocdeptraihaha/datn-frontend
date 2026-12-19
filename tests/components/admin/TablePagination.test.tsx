import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TablePagination, pageWindow } from "@/components/admin/TablePagination";

afterEach(() => cleanup());

describe("pageWindow", () => {
  it("keeps every page when the list is short", () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
  });

  it("collapses the gap between the current page and the edges", () => {
    expect(pageWindow(6, 20)).toEqual([1, "gap", 5, 6, 7, "gap", 20]);
    expect(pageWindow(1, 20)).toEqual([1, 2, "gap", 20]);
    expect(pageWindow(20, 20)).toEqual([1, "gap", 19, 20]);
  });
});

describe("TablePagination", () => {
  it("shows the current range and pages to the requested page", () => {
    const onPageChange = vi.fn();
    render(
      <TablePagination
        page={2}
        lastPage={5}
        total={94}
        perPage={20}
        itemLabel="sản phẩm"
        onPageChange={onPageChange}
      />,
    );

    expect(screen.getByText("Hiển thị 21–40 trong 94 sản phẩm")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "3" }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole("button", { name: "Trang trước" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it("disables the arrows on the first page", () => {
    render(
      <TablePagination
        page={1}
        lastPage={4}
        total={70}
        perPage={20}
        itemLabel="đơn hàng"
        onPageChange={() => {}}
      />,
    );

    expect(
      (screen.getByRole("button", { name: "Trang trước" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
