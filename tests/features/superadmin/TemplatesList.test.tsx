import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TemplatesList from "@/features/superadmin/templates/TemplatesList";
import api from "@/lib/api";

const { get } = vi.hoisted(() => ({
  get: vi.fn(async () => ({
    data: {
      data: Array.from({ length: 6 }, (_, i) => ({
        id: i + 1,
        name: `Demo ${i + 1}`,
        slug: `demo-${i + 1}`,
        status: "draft",
      })),
    },
  })),
}));
vi.mock("@/lib/api", () => ({ default: { post: vi.fn(), get } }));
vi.mock("@/components/superadmin/SuperAdminAccess", () => ({
  useSuperAdminAccess: () => ({ can: () => true }),
}));

describe("TemplatesList", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });
  it("phân trang và tìm kiếm", async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={qc}>
        <TemplatesList />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Demo 6")).toBeTruthy();
    expect(screen.queryByText("Demo 1")).toBeNull();
    fireEvent.click(screen.getByText("Trang sau"));
    expect(await screen.findByText("Demo 1")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/Tên, slug/i), {
      target: { value: "Demo 6" },
    });
    expect(await screen.findByText("Demo 6")).toBeTruthy();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        data: {
          id: 7,
          name: "New draft",
          slug: "puck-electronics",
          status: "draft",
        },
      },
    });
    vi.mocked(api.post).mockImplementationOnce(() => new Promise(() => {}));
    fireEvent.click(screen.getByRole("button", { name: /Nhập mẫu có sẵn/i }));
    expect(await screen.findByText("New draft")).toBeTruthy();
    vi.restoreAllMocks();
  });
});
