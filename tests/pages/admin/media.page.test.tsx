import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import { entitlementResponse } from "../../support/merchant-entitlements-fixture";
import AdminMediaPage from "@/app/(app)/admin/media/page";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("@/components/admin/AdminAccessProvider", async () => (await import("../../support/test-mocks")).createAdminAccessMockModule());
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success"]),
);
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...props} />;
  },
}));

const initialMedia = [
  {
    id: 7,
    url: "https://cdn.example.com/a.png",
    mime_type: "image/png",
    size_bytes: 1024,
    alt_text: "Ảnh cũ",
    created_at: "2026-11-01T00:00:00Z",
  },
];

afterEach(cleanup);

const openRename = async () => {
  await screen.findByText("Ảnh cũ");
  fireEvent.click(screen.getByTitle("Đổi tên ảnh"));
  return screen.findByRole("dialog");
};

describe("media rename form", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockImplementation(async (url) => url === "/admin/subscription/entitlements" ? entitlementResponse() : { data: { data: initialMedia } });
  });

  it("prefills the current alt text and puts a trimmed value", async () => {
    vi.mocked(api.put).mockResolvedValue({
      data: { data: { ...initialMedia[0], alt_text: "Ảnh mới" } },
    });

    render(<AdminMediaPage />, { wrapper: QueryWrapper });
    const dialog = await openRename();

    const input = within(dialog).getByLabelText("Tên ảnh") as HTMLInputElement;
    expect(input.value).toBe("Ảnh cũ");

    fireEvent.change(input, { target: { value: "  Ảnh mới  " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu tên" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/admin/media/7", { alt_text: "Ảnh mới" });
  });

  it("maps an alt_text 422 onto the field and keeps the dialog open", async () => {
    vi.mocked(api.put).mockRejectedValue({
      response: { status: 422, data: { message: "Invalid", errors: { alt_text: ["Tên quá dài."] } } },
    });

    render(<AdminMediaPage />, { wrapper: QueryWrapper });
    const dialog = await openRename();

    fireEvent.change(within(dialog).getByLabelText("Tên ảnh"), {
      target: { value: "Tên mới" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu tên" }));

    expect(await screen.findByText("Tên quá dài.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBe(dialog);
  });
});
