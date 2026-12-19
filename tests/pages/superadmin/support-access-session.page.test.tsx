import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { createSuperAdminAccess, createTestQueryClient, QueryWrapper } from "../../support/test-utils";
import {
  SuperAdminAccessProvider,
  useSuperAdminAccess,
} from "@/components/superadmin/SuperAdminAccess";
import SupportWorkspacePage from "@/app/(app)/superadmin/support-access/[sessionId]/page";

const { replaceMock } = vi.hoisted(() => ({ replaceMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useParams: () => ({ sessionId: "42" }),
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const renderPage = (access = createSuperAdminAccess({ permissions: ["support.access", "platform.view"] })) =>
  render(
    <SuperAdminAccessProvider initialAccess={access}>
      <SupportWorkspacePage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

function SupportAccessProbe() {
  const access = useSuperAdminAccess();
  return (
    <span data-testid="support-state">
      {access.supportAccess ? `active:${access.supportAccess.id}` : "none"}
    </span>
  );
}

const workspace = {
  tenant: { id: "shop-a", store_name: "Bếp Nhà", status: "active" },
  products: [
    { id: 1, name: "Nồi chiên" },
    { id: 2, name: "Bếp từ" },
  ],
  orders: [
    { id: 101, status: "open" },
    { id: 102, status: "completed" },
  ],
  expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
};

afterEach(cleanup);

describe("SuperAdminSupportWorkspacePage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders read-only tenant scope from the workspace endpoint on the platform origin", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: workspace } });

    renderPage();

    expect(await screen.findByText("Bếp Nhà")).toBeTruthy();
    expect(screen.getByText("Nồi chiên")).toBeTruthy();
    expect(screen.getByText("Bếp từ")).toBeTruthy();
    expect(screen.getByText("#101")).toBeTruthy();
    expect(screen.getAllByText("Chỉ đọc").length).toBeGreaterThan(0);
    expect(screen.getByText(/Không gửi mã phiên sang Merchant Admin/)).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith("/superadmin/support-access/42/workspace");
    expect(api.get).not.toHaveBeenCalledWith(expect.stringContaining("support_session"));
  });

  it("ends the session from the workspace and returns to the session list", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: workspace } });
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    renderPage();
    await screen.findByText("Bếp Nhà");

    fireEvent.click(screen.getByRole("button", { name: "Thoát hỗ trợ" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Kết thúc phiên" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/support-access/42/end"),
    );
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/superadmin/support-access"));
  });

  it("clears the support access context and cached workspace after ending", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: workspace } });
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    const client = createTestQueryClient();
    const access = createSuperAdminAccess({
      permissions: ["support.access", "platform.view"],
      supportAccess: {
        id: 42,
        tenant_id: "shop-a",
        tenant_name: "Bếp Nhà",
        mode: "read_only",
      },
    });

    render(
      <QueryClientProvider client={client}>
        <SuperAdminAccessProvider initialAccess={access}>
          <SupportAccessProbe />
          <SupportWorkspacePage />
        </SuperAdminAccessProvider>
      </QueryClientProvider>,
    );
    await screen.findByText("Bếp Nhà");
    expect(screen.getByTestId("support-state").textContent).toBe("active:42");
    expect(
      client.getQueryData(["superadmin", "support-access", "workspace", "42"]),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Thoát hỗ trợ" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Kết thúc phiên" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/support-access/42/end"),
    );
    await waitFor(() =>
      expect(screen.getByTestId("support-state").textContent).toBe("none"),
    );
    expect(
      client.getQueryData(["superadmin", "support-access", "workspace", "42"]),
    ).toBeUndefined();
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/superadmin/support-access"));
  });

  it("fails closed for an expired or ended support session", async () => {
    vi.mocked(api.get).mockRejectedValue({
      response: {
        status: 403,
        data: { message: "Phiên truy cập hỗ trợ đã hết hạn hoặc đã kết thúc.", code: "support_access_expired" },
      },
    });

    renderPage();

    expect(
      await screen.findByText(/Phiên truy cập hỗ trợ đã hết hạn hoặc đã kết thúc/),
    ).toBeTruthy();
    expect(screen.queryByText("Bếp Nhà")).toBeNull();
  });

  it("hides scoped data after the local expiry time passes", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: {
          ...workspace,
          expires_at: new Date(Date.now() - 60_000).toISOString(),
        },
      },
    });

    renderPage();

    expect(await screen.findByText(/Phiên hỗ trợ đã hết hạn/)).toBeTruthy();
    expect(screen.queryByText("Bếp Nhà")).toBeNull();
    expect(screen.queryByText("Nồi chiên")).toBeNull();
  });

  it("denies opening the workspace without support.access", async () => {
    renderPage(createSuperAdminAccess({ permissions: ["platform.view"] }));

    expect(screen.getByText(/Bạn không có quyền mở không gian hỗ trợ/)).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });
});
