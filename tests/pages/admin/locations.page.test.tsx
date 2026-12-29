import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import LocationsPage from "@/app/(app)/admin/locations/page";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "patch", "delete"], {
    tenantIdKey: true,
  }),
);
const access = vi.hoisted(() => ({ tenantId: "shop-a", accessReady: true, can: (): boolean => true }));
vi.mock("@/components/admin/AdminAccessProvider", () => ({ useAdminAccess: () => access }));

vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success", "warning"]),
);

vi.mock("@/components/address/AddressFields", () => ({
  default: ({
    onChange,
    errors,
  }: {
    onChange: (value: Record<string, unknown>) => void;
    errors?: { street?: string; province?: string; ward?: string };
  }) => (
    <div>
      <button
        type="button"
        onClick={() =>
          onChange({
            street: "12 Lê Lợi",
            provinceCode: 79,
            provinceName: "TP. Hồ Chí Minh",
            wardCode: 26734,
            wardName: "Bến Nghé",
          })
        }
      >
        Chọn địa chỉ
      </button>
      {errors?.street ? <p role="alert">{errors.street}</p> : null}
      {errors?.province ? <p role="alert">{errors.province}</p> : null}
      {errors?.ward ? <p role="alert">{errors.ward}</p> : null}
    </div>
  ),
}));

afterEach(cleanup);

beforeEach(() => {
  vi.resetAllMocks();
  access.tenantId = "shop-a";
  access.accessReady = true;
  access.can = () => true;
  vi.mocked(api.get).mockResolvedValue({ data: { data: [] } });
});

const openModal = async () => {
  render(<LocationsPage />, { wrapper: QueryWrapper });
  fireEvent.click(screen.getByRole("button", { name: "Thêm kho" }));
  return screen.findByLabelText("Mã kho");
};

const existingLocation = {
  id: 1, code: "WH-DEFAULT", name: "Kho mặc định", address: null,
  is_active: true, is_default: true,
};

describe("location form", () => {
  it("updates the existing default warehouse address and refreshes the row without creating or changing the warehouse", async () => {
    const saved = { ...existingLocation, address: "12 Lê Lợi, Bến Nghé, TP. Hồ Chí Minh", province_id: 79 };
    vi.mocked(api.get).mockResolvedValueOnce({ data: { data: [existingLocation] } });
    vi.mocked(api.get).mockResolvedValue({ data: { data: [saved] } });
    vi.mocked(api.patch).mockResolvedValue({ data: { data: saved } });
    render(<LocationsPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText("Chưa cập nhật")).toBeTruthy();
    expect(screen.getByText("(Mặc định)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sửa địa chỉ kho WH-DEFAULT" }));
    expect(await screen.findByText("Cập nhật địa chỉ kho")).toBeTruthy();
    expect((screen.getByLabelText("Mã kho") as HTMLInputElement).readOnly).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Chọn địa chỉ" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith("/admin/locations/1", {
      province_id: 79, district_id: null, address: saved.address,
    }));
    expect(api.post).not.toHaveBeenCalled();
    expect(await screen.findByText(saved.address)).toBeTruthy();
    expect(screen.getAllByRole("row", { name: /WH-DEFAULT/ })).toHaveLength(1);
  });

  it("retains the address selection after a failed update and allows retry", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: [existingLocation] } });
    vi.mocked(api.patch).mockRejectedValueOnce({ response: { status: 422, data: { errors: { address: ["Địa chỉ chưa hợp lệ."] } } } });
    render(<LocationsPage />, { wrapper: QueryWrapper });
    fireEvent.click(await screen.findByRole("button", { name: "Sửa địa chỉ kho WH-DEFAULT" }));
    fireEvent.click(screen.getByRole("button", { name: "Chọn địa chỉ" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
    expect(await screen.findByText("Địa chỉ chưa hợp lệ.")).toBeTruthy();
    expect(screen.getByText("Chưa cập nhật")).toBeTruthy();
    expect(api.patch).toHaveBeenCalledTimes(1);
    vi.mocked(api.patch).mockResolvedValue({ data: { data: { ...existingLocation, address: "12 Lê Lợi, Bến Nghé, TP. Hồ Chí Minh" } } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(api.post).not.toHaveBeenCalled();
  });

  it("does not allow a view-only staff account to create or edit a warehouse", async () => {
    access.can = () => false;
    vi.mocked(api.get).mockResolvedValue({ data: { data: [existingLocation] } });
    render(<LocationsPage />, { wrapper: QueryWrapper });
    await screen.findByText("WH-DEFAULT");
    expect(screen.queryByRole("button", { name: "Thêm kho" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sửa địa chỉ kho WH-DEFAULT" })).toBeNull();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it("closes an edit draft when switching tenant, even when warehouse IDs overlap", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: [existingLocation] } });
    const { rerender } = render(<LocationsPage />, { wrapper: QueryWrapper });
    fireEvent.click(await screen.findByRole("button", { name: "Sửa địa chỉ kho WH-DEFAULT" }));
    expect(await screen.findByText("Cập nhật địa chỉ kho")).toBeTruthy();
    access.tenantId = "shop-b";
    rerender(<LocationsPage />);
    expect(screen.queryByText("Cập nhật địa chỉ kho")).toBeNull();
    expect(api.patch).not.toHaveBeenCalled();
  });
  it("requires the administrative address", async () => {
    await openModal();
    fireEvent.change(screen.getByLabelText("Mã kho"), { target: { value: "WH01" } });
    fireEvent.change(screen.getByLabelText("Tên kho"), { target: { value: "Kho chính" } });

    fireEvent.click(screen.getByRole("button", { name: "Lưu kho" }));

    expect(await screen.findByText("Vui lòng chọn tỉnh/thành.")).toBeTruthy();
    expect(screen.getByText("Vui lòng chọn phường/xã.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("submits the picker codes and composed address label", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { id: 3, name: "Kho chính", code: "WH01", is_active: true } },
    });

    await openModal();
    fireEvent.change(screen.getByLabelText("Mã kho"), { target: { value: "WH01" } });
    fireEvent.change(screen.getByLabelText("Tên kho"), { target: { value: "Kho chính" } });
    fireEvent.click(screen.getByRole("button", { name: "Chọn địa chỉ" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu kho" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/admin/locations",
      expect.objectContaining({
        name: "Kho chính",
        code: "WH01",
        province_id: 79,
        district_id: null,
        address: expect.stringContaining("Bến Nghé"),
      }),
    );
  });

  it("keeps the modal values after a 422 on the code", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { code: ["Mã kho đã tồn tại."] },
        },
      },
    });

    await openModal();
    fireEvent.change(screen.getByLabelText("Mã kho"), { target: { value: "WH01" } });
    fireEvent.change(screen.getByLabelText("Tên kho"), { target: { value: "Kho chính" } });
    fireEvent.click(screen.getByRole("button", { name: "Chọn địa chỉ" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu kho" }));

    expect(await screen.findByText("Mã kho đã tồn tại.")).toBeTruthy();
    expect((screen.getByLabelText("Mã kho") as HTMLInputElement).value).toBe("WH01");
  });

  it("shows the new location optimistically and reconciles the saved row", async () => {
    type SavedLocation = {
      id: number;
      name: string;
      code: string;
      is_active: boolean;
    };
    const request = Promise.withResolvers<{ data: { data: SavedLocation } }>();
    vi.mocked(api.post).mockReturnValue(request.promise);
    render(<LocationsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Chưa có kho hàng nào.");
    fireEvent.click(screen.getByRole("button", { name: "Thêm kho" }));
    fireEvent.change(screen.getByLabelText("Mã kho"), { target: { value: "WH01" } });
    fireEvent.change(screen.getByLabelText("Tên kho"), { target: { value: "Kho chính" } });
    fireEvent.click(screen.getByRole("button", { name: "Chọn địa chỉ" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu kho" }));

    const pending = await screen.findByRole("row", { name: /WH01/ });
    expect(pending.getAttribute("aria-busy")).toBe("true");
    expect(
      (screen.getByRole("button", { name: "Thêm kho" }) as HTMLButtonElement).disabled,
    ).toBe(true);

    vi.mocked(api.get).mockReturnValue(new Promise(() => {}));
    const saved: SavedLocation = {
      id: 3,
      name: "Kho chính",
      code: "WH01",
      is_active: true,
    };
    await act(async () => request.resolve({ data: { data: saved } }));

    const confirmed = await screen.findByRole("row", { name: /WH01/ });
    expect(confirmed.getAttribute("aria-busy")).toBe("false");
    expect(screen.getAllByRole("row", { name: /WH01/ })).toHaveLength(1);
    expect(
      (screen.getByRole("button", { name: "Thêm kho" }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("maps address server errors back to the fields and keeps the selection for retry", async () => {
    vi.mocked(api.post).mockRejectedValueOnce({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: {
            province_id: ["Tỉnh/thành không tồn tại."],
            address: ["Địa chỉ không hợp lệ."],
          },
        },
      },
    });

    await openModal();
    fireEvent.change(screen.getByLabelText("Mã kho"), { target: { value: "WH01" } });
    fireEvent.change(screen.getByLabelText("Tên kho"), { target: { value: "Kho chính" } });
    fireEvent.click(screen.getByRole("button", { name: "Chọn địa chỉ" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu kho" }));

    expect(await screen.findByText("Tỉnh/thành không tồn tại.")).toBeTruthy();
    expect(screen.getByText("Địa chỉ không hợp lệ.")).toBeTruthy();
    expect((screen.getByLabelText("Mã kho") as HTMLInputElement).value).toBe("WH01");

    vi.mocked(api.post).mockResolvedValue({
      data: { data: { id: 3, name: "Kho chính", code: "WH01", is_active: true } },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lưu kho" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post).toHaveBeenLastCalledWith("/admin/locations", {
      name: "Kho chính",
      code: "WH01",
      province_id: 79,
      district_id: null,
      address: "12 Lê Lợi, Bến Nghé, TP. Hồ Chí Minh",
    });
  });
});
