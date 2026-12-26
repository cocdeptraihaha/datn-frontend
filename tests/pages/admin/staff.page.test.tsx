import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import { entitlementResponse } from "../../support/merchant-entitlements-fixture";
import StaffPage from "@/app/(app)/admin/staff/page";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success", "warning"]),
);
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(),
);

const member = {
  id: 2,
  role: "staff",
  user: { id: 2, name: "Nguyễn Văn B", email: "nv@example.com" },
  permissions: null,
  groups: ["orders"],
};

const GROUP_LABEL = "Đơn hàng & xử lý giao hàng";

afterEach(cleanup);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/admin/subscription/entitlements") return entitlementResponse();
    if (url === "/admin/staff") return { data: { data: [member] } };
    if (url === "/admin/staff/invitations") return { data: { data: [] } };
    throw new Error(`Unexpected GET ${url}`);
  });
});

const renderPage = async () => {
  render(<StaffPage />, { wrapper: QueryWrapper });
  await screen.findByText("nv@example.com");
};

describe("staff forms", () => {
  it("blocks an incomplete invitation and never posts", async () => {
    await renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Gửi lời mời" }));

    expect(await screen.findByText("Vui lòng nhập họ tên.")).toBeTruthy();
    expect(screen.getByText("Vui lòng nhập email.")).toBeTruthy();
    expect(screen.getByText("Chọn ít nhất một nhóm quyền.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("invites with the selected permission groups", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { id: 9, email: "a@example.com", name: "A", status: "pending", groups: ["orders"] } },
    });

    await renderPage();
    fireEvent.change(screen.getByLabelText("Họ tên"), {
      target: { value: "Nguyễn Văn A" },
    });
    fireEvent.change(screen.getByLabelText("Email nhận lời mời"), {
      target: { value: "a@example.com" },
    });
    fireEvent.click(screen.getByLabelText(GROUP_LABEL));
    fireEvent.click(screen.getByRole("button", { name: "Gửi lời mời" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/staff/invitations", {
      name: "Nguyễn Văn A",
      email: "a@example.com",
      groups: ["orders"],
    });
  });

  it("requires at least one group when editing permissions", async () => {
    vi.mocked(api.put).mockResolvedValue({
      data: { data: { ...member } },
    });

    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Chỉnh sửa quyền" }));

    const checkboxes = screen.getAllByLabelText(GROUP_LABEL);
    expect(checkboxes).toHaveLength(2);
    fireEvent.click(checkboxes[1]);
    fireEvent.click(screen.getByRole("button", { name: "Lưu quyền" }));

    expect(await screen.findByText("Chọn ít nhất một nhóm quyền.")).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByLabelText(GROUP_LABEL)[1]);
    fireEvent.click(screen.getByRole("button", { name: "Lưu quyền" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/admin/staff/2", {
      groups: ["orders"],
    });
  });
});
