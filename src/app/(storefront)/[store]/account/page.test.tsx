import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import customerApi from "@/lib/customerApi";
import { parseStoredAddress } from "@/lib/provinces";
import { QueryWrapper } from "@/test-utils";
import AccountPage from "./page";

const { authMock } = vi.hoisted(() => ({
  authMock: {
    account: { id: 1, name: "Buyer", email: "buyer@example.test" },
    customer: {
      id: 9,
      name: "Buyer",
      gender: "male",
      default_address: {
        street: "12 Lê Lợi",
        city: "TP.HCM",
        ward: "Bến Thành",
        province_code: 79,
        ward_code: 26743,
      },
    },
    loading: false,
    logout: vi.fn(),
    refresh: vi.fn().mockResolvedValue(undefined),
    requestOtp: vi.fn(),
    verifyOtp: vi.fn(),
  },
}));

vi.mock("@/components/storefront/CustomerAuthProvider", () => ({
  useCustomerAuth: () => authMock,
}));
vi.mock("@/components/storefront/CustomerLoginProvider", () => ({
  useCustomerLogin: () => ({ openLogin: vi.fn() }),
}));
vi.mock("@/lib/customerApi", () => ({
  default: { put: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/queries", async () => {
  const actual = await vi.importActual<typeof import("@/lib/queries")>("@/lib/queries");
  return {
    ...actual,
    useCustomerOrderHistoryQuery: () => ({
      data: { orders: [], pageInfo: null },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
    useCustomerOrderDetailQuery: () => ({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
  };
});
vi.mock("@/lib/provinces", async () => {
  const actual = await vi.importActual<typeof import("@/lib/provinces")>("@/lib/provinces");
  return { ...actual, parseStoredAddress: vi.fn().mockResolvedValue({}) };
});
vi.mock("@/components/address/AddressFields", () => ({
  default: ({
    value,
    onChange,
    errors,
  }: {
    value: { street: string; provinceCode: number | null; provinceName: string; wardCode: number | null; wardName: string };
    onChange: (next: typeof value) => void;
    errors?: { street?: string; province?: string; ward?: string };
  }) => (
    <div>
      <input
        aria-label="Địa chỉ chi tiết"
        value={value.street}
        onChange={(event) => onChange({ ...value, street: event.target.value })}
      />
      <button
        type="button"
        onClick={() => onChange({ ...value, provinceCode: null, provinceName: "", wardCode: null, wardName: "" })}
      >
        Xóa tỉnh/phường
      </button>
      {errors?.street ? <p role="alert">{errors.street}</p> : null}
      {errors?.province ? <p role="alert">{errors.province}</p> : null}
      {errors?.ward ? <p role="alert">{errors.ward}</p> : null}
    </div>
  ),
}));

const put = customerApi.put as unknown as ReturnType<typeof vi.fn>;

const renderAccount = () =>
  render(
    <QueryWrapper>
      <AccountPage />
    </QueryWrapper>,
  );

afterEach(cleanup);

describe("account page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authMock.refresh.mockResolvedValue(undefined);
    (parseStoredAddress as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      street: "",
      provinceCode: null,
      provinceName: "",
      wardCode: null,
      wardName: "",
    });
  });

  it("blocks a blank profile name and never PUTs", async () => {
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Hồ sơ" }));

    fireEvent.change(screen.getByLabelText("Họ tên"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật hồ sơ" }));

    expect(await screen.findByText("Vui lòng nhập họ và tên.")).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });

  it("saves a trimmed profile and refreshes", async () => {
    put.mockResolvedValue({ data: { data: {} } });
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Hồ sơ" }));

    fireEvent.change(screen.getByLabelText("Họ tên"), { target: { value: "  Nguyễn An  " } });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật hồ sơ" }));

    await waitFor(() => expect(put).toHaveBeenCalledWith("/customer/profile", {
      name: "Nguyễn An",
      gender: "male",
    }));
    await waitFor(() => expect(authMock.refresh).toHaveBeenCalled());
  });

  it("blocks an address missing province/ward and never PUTs", async () => {
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Địa chỉ giao hàng" }));

    fireEvent.click(screen.getByRole("button", { name: "Xóa tỉnh/phường" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));

    expect(await screen.findByText("Vui lòng chọn tỉnh/thành.")).toBeTruthy();
    expect(screen.getByText("Vui lòng chọn phường/xã.")).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });

  it("saves the address payload the backend expects", async () => {
    put.mockResolvedValue({ data: { data: {} } });
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Địa chỉ giao hàng" }));

    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));

    await waitFor(() => expect(put).toHaveBeenCalledWith("/customer/addresses", {
      address: {
        street: "12 Lê Lợi",
        city: "TP.HCM",
        ward: "Bến Thành",
        province_code: 79,
        ward_code: 26743,
      },
    }));
  });
});
