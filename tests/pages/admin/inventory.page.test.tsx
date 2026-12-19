import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminInventoryPage from "@/app/(app)/admin/inventory/page";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success", "warning"]),
);

const level = {
  id: 11,
  location_id: 2,
  variant_id: 5,
  on_hand: 10,
  committed: 2,
  available: 8,
  incoming: 0,
  location: { id: 2, name: "Kho chính" },
  variant: { id: 5, sku: "SKU-5", product_id: 1 },
};

afterEach(cleanup);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.get).mockResolvedValue({
    data: { data: [level], meta: {} },
  });
});

const openAdjust = async () => {
  render(<AdminInventoryPage />, { wrapper: QueryWrapper });
  await screen.findByText("SKU-5");
  fireEvent.click(screen.getByRole("button", { name: "Điều chỉnh" }));
  return screen.findByText("Điều chỉnh tồn kho");
};

describe("admin inventory adjustment", () => {
  it("requires a quantity before posting", async () => {
    await openAdjust();

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    expect(await screen.findByText("Vui lòng nhập số lượng hợp lệ.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("sends a negative signed quantity for a subtraction", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: { on_hand: 5, available: 3 } } });

    await openAdjust();
    fireEvent.change(screen.getByLabelText("Số lượng"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: /Trừ/ }));
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/inventory/adjust", {
      location_id: 2,
      variant_id: 5,
      qty: -5,
      type: "on_hand",
      reason: "manual_adjustment",
    });
  });

  it("keeps the modal and quantity after a 422", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { qty: ["Số lượng vượt quá tồn kho."] },
        },
      },
    });

    await openAdjust();
    fireEvent.change(screen.getByLabelText("Số lượng"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    expect(await screen.findByText("Số lượng vượt quá tồn kho.")).toBeTruthy();
    expect((screen.getByLabelText("Số lượng") as HTMLInputElement).value).toBe("5");
  });
});
