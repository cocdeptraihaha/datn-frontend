import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminStoreMenu from "@/components/admin/AdminStoreMenu";

const { mockPush, accessState } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  accessState: {
    stores: [] as Array<{ id: string; name: string; domain: string | null; role: string }>,
    tenantId: null as string | null,
    tenantName: null as string | null,
    loading: false,
    switchingStoreId: null as string | null,
    switchStore: vi.fn<(storeId: string) => Promise<boolean>>(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => accessState,
}));

vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  DropdownMenuContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({
    children,
    disabled,
    onSelect,
  }: {
    children?: React.ReactNode;
    disabled?: boolean;
    onSelect?: (event: { preventDefault: () => void }) => void;
  }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect?.({ preventDefault: vi.fn() })}
    >
      {children}
    </button>
  ),
  DropdownMenuLabel: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
}));

describe("AdminStoreMenu", () => {
  beforeEach(() => {
    mockPush.mockReset();
    accessState.switchStore.mockReset();
    accessState.loading = false;
    accessState.switchingStoreId = null;
    accessState.tenantId = "shop-a";
    accessState.tenantName = "Shop A";
    accessState.stores = [
      { id: "shop-a", name: "Shop A", domain: "shop-a.localhost", role: "owner" },
      { id: "shop-b", name: "Shop B", domain: "shop-b.localhost", role: "staff" },
    ];
  });

  afterEach(cleanup);

  it("switches to another shop and returns to the admin dashboard", async () => {
    accessState.switchStore.mockResolvedValue(true);
    render(<AdminStoreMenu roleLabel="Owner" />);

    fireEvent.click(screen.getByRole("button", { name: /Shop B/ }));

    await waitFor(() => expect(accessState.switchStore).toHaveBeenCalledWith("shop-b"));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/admin"));
  });

  it("keeps the current shop disabled and does not resubmit while a switch is pending", () => {
    accessState.switchingStoreId = "shop-b";
    render(<AdminStoreMenu roleLabel="Owner" />);

    const current = screen.getByRole("button", { name: /Shop A/ }) as HTMLButtonElement;
    const pending = screen.getByRole("button", { name: /Shop B/ }) as HTMLButtonElement;

    expect(current.disabled).toBe(true);
    expect(pending.disabled).toBe(true);
    fireEvent.click(pending);
    expect(accessState.switchStore).not.toHaveBeenCalled();
  });

  it("disables the trigger and store items while the access context is loading", () => {
    accessState.loading = true;
    render(<AdminStoreMenu roleLabel="Owner" />);

    const trigger = screen.getByRole("button", { name: "Chọn cửa hàng" }) as HTMLButtonElement;
    expect(trigger.disabled).toBe(true);

    const otherShop = screen.getByRole("button", { name: /Shop B/ }) as HTMLButtonElement;
    expect(otherShop.disabled).toBe(true);
    fireEvent.click(otherShop);
    expect(accessState.switchStore).not.toHaveBeenCalled();
  });

  it("does not navigate when switching fails", async () => {
    accessState.switchStore.mockResolvedValue(false);
    render(<AdminStoreMenu roleLabel="Owner" />);

    fireEvent.click(screen.getByRole("button", { name: /Shop B/ }));

    await waitFor(() => expect(accessState.switchStore).toHaveBeenCalledWith("shop-b"));
    expect(mockPush).not.toHaveBeenCalled();
  });
});
