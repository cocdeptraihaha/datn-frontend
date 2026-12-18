import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import LocationsPage from "./page";

vi.mock("@/lib/api", async () =>
  (await import("@/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("sonner", async () =>
  (await import("@/test-mocks")).createSonnerMockModule(["error", "success", "warning"]),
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
  vi.mocked(api.get).mockResolvedValue({ data: { data: [] } });
});

const openModal = async () => {
  render(<LocationsPage />, { wrapper: QueryWrapper });
  fireEvent.click(screen.getByRole("button", { name: "Thêm kho" }));
  return screen.findByLabelText("Mã kho");
};

describe("location form", () => {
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
});
