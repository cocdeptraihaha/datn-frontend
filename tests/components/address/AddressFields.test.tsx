import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import AddressFields from "@/components/address/AddressFields";
import type { AddressValue } from "@/lib/provinces";

vi.mock("@/features/address/queries", () => ({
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
  })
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

  it("keeps admin styling and renders the ward portal under body by default", () => {
    render(<AddressFields value={baseValue()} onChange={vi.fn()} />);

    const street = screen.getByLabelText("Địa chỉ chi tiết");
    expect(street.className).toContain("bg-gray-50");
    expect(street.className).not.toContain("bg-tenant-background");

    fireEvent.focus(wardInput());
    const listbox = screen.getByRole("listbox");
    expect(listbox.className).toContain("bg-white");
    expect(listbox.parentElement).toBe(document.body);
  });

  it("uses tenant styles and portals into the storefront layout when opted in", () => {
    const { container } = render(
      <div className="storefront-layout">
        <AddressFields
          value={baseValue()}
          onChange={vi.fn()}
          storefront
          errors={{
            street: "Sai địa chỉ",
            province: "Sai tỉnh",
            ward: "Sai phường",
          }}
        />
      </div>,
    );

    const street = screen.getByLabelText("Địa chỉ chi tiết");
    expect(street.className).toContain("bg-tenant-background");
    expect(street.className).toContain("text-tenant-foreground");
    expect(street.className).not.toContain("bg-gray-50");

    const province = screen.getByLabelText(/Tỉnh \/ Thành phố/) as HTMLSelectElement;
    expect(province.className).toContain("bg-tenant-background");
    expect(province.querySelector("option")?.className).toContain("bg-tenant-surface");
    expect(province.querySelector("option")?.className).toContain("text-tenant-foreground");

    expect(screen.getByText("Sai địa chỉ").className).toContain("bg-rose-50");
    expect(screen.getByText("Sai địa chỉ").className).toContain("text-rose-700");

    const hint = screen.getByText(/Đơn vị hành chính được cập nhật/);
    expect(hint.className).toContain("text-tenant-foreground/60");

    fireEvent.focus(wardInput());
    const listbox = screen.getByRole("listbox");
    expect(listbox.className).toContain("bg-tenant-surface");
    expect(listbox.className).toContain("text-tenant-foreground");
    expect(listbox.className).not.toContain("bg-white");
    expect(listbox.parentElement).toBe(container.querySelector(".storefront-layout"));
    expect(listbox.style.position).toBe("fixed");

    const activeOption = screen.getByRole("option", { name: "Phường Bến Thành" });
    expect(activeOption.querySelector("button")?.className).toContain("bg-tenant-primary");
    expect(activeOption.querySelector("button")?.className).toContain("text-tenant-primary-foreground");
  });

  it("applies mobile-only storefront typography and touch targets without changing admin defaults", () => {
    render(
      <div className="storefront-layout">
        <AddressFields value={baseValue()} onChange={vi.fn()} storefront />
      </div>,
    );

    const street = screen.getByLabelText("Địa chỉ chi tiết");
    expect(street.className).toContain("max-sm:text-base");
    expect(street.className).toContain("max-sm:min-h-12");

    const province = screen.getByLabelText(/Tỉnh \/ Thành phố/);
    expect(province.className).toContain("max-sm:text-base");
    expect(province.className).toContain("max-sm:min-h-12");

    const label = document.querySelector('label[for="address-street"]');
    expect(label?.className).toContain("max-sm:text-sm");

    fireEvent.focus(wardInput());
    const optionButton = screen
      .getByRole("option", { name: "Phường Bến Thành" })
      .querySelector("button");
    expect(optionButton?.className).toContain("max-sm:min-h-12");
    expect(optionButton?.className).toContain("max-sm:text-base");
    cleanup();

    render(<AddressFields value={baseValue()} onChange={vi.fn()} />);
    const adminStreet = screen.getByLabelText("Địa chỉ chi tiết");
    expect(adminStreet.className).not.toContain("max-sm:text-base");
    expect(adminStreet.className).not.toContain("max-sm:min-h-12");
  });
});
