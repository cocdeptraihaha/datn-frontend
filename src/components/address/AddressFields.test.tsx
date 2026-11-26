import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import AddressFields from "./AddressFields";
import type { AddressValue } from "@/lib/provinces";

vi.mock("@/lib/queries", () => ({
  useProvincesQuery: () => ({
    data: [
      { code: 79, name: "Thành phố Hồ Chí Minh", division_type: "thành phố trung ương" },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useWardsQuery: () => ({
    data: [
      { code: 26743, name: "Phường Bến Thành", division_type: "phường", province_code: 79 },
      { code: 26737, name: "Phường Tân Định", division_type: "phường", province_code: 79 },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

const baseValue = (): AddressValue => ({
  street: "12 Lê Lợi",
  provinceCode: 79,
  provinceName: "Thành phố Hồ Chí Minh",
  wardCode: null,
  wardName: "",
});

const wardInput = () => screen.getByPlaceholderText("Chọn hoặc tìm phường/xã...");

describe("AddressFields ward combobox", () => {
  afterEach(cleanup);

  it("opens on focus and lists wards", () => {
    render(<AddressFields value={baseValue()} onChange={vi.fn()} />);

    fireEvent.focus(wardInput());

    expect(screen.getByRole("option", { name: "Phường Bến Thành" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Phường Tân Định" })).toBeTruthy();
  });

  it("selects a ward and reports its code", () => {
    const onChange = vi.fn();
    render(<AddressFields value={baseValue()} onChange={onChange} />);

    fireEvent.focus(wardInput());
    const option = screen.getByRole("option", { name: "Phường Bến Thành" });
    const button = option.querySelector("button");
    expect(button).not.toBeNull();
    fireEvent.click(button as HTMLButtonElement);

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ wardCode: 26743, wardName: "Phường Bến Thành" }),
    );
  });

  it("filters wards while typing", () => {
    render(<AddressFields value={baseValue()} onChange={vi.fn()} />);

    const input = wardInput();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "tân" } });

    expect(screen.getByRole("option", { name: "Phường Tân Định" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Phường Bến Thành" })).toBeNull();
  });
});
