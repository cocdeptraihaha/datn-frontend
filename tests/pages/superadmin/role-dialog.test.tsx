import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/superadmin/SuperAdminAccess", () => ({
  useSuperAdminAccess: () => ({
    user: { id: 1 },
    can: () => true,
    role: "super_admin",
    grantableRoles: ["super_admin", "platform_support"],
  }),
}));

vi.mock("@/lib/superadmin/api", () => ({
  useSuperAdminSingleton: () => ({
    data: {
      roles: [
        { name: "super_admin", permissions: ["*"] },
        { name: "platform_support", permissions: ["tickets.view"] },
        { name: "platform_ops", permissions: ["other"] },
      ],
      permissions: {
        "tickets.view": "Xem hỗ trợ",
        other: "Khác",
      },
    },
  }),
}));

import PlatformRoleDialog from "@/features/superadmin/users/detail/PlatformRoleDialog";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PlatformRoleDialog", () => {
  it("shows permissions for grantable roles and omits platform_ops", () => {
    render(
      <PlatformRoleDialog
        user={{ id: 2 }}
        onClose={vi.fn()}
        onDone={vi.fn()}
      />,
    );

    const combobox = screen.getByRole("combobox");
    const optionValues = Array.from(combobox.querySelectorAll("option")).map(
      (option) => (option as HTMLOptionElement).value,
    );
    expect(screen.queryByRole("option", { name: /platform_ops/i })).toBeNull();
    expect(optionValues.includes("platform_ops")).toBe(false);

    fireEvent.change(combobox, { target: { value: "platform_support" } });
    expect(screen.getByText("Xem hỗ trợ")).toBeTruthy();
    expect(screen.queryByText("Khác")).toBeNull();

    fireEvent.change(combobox, { target: { value: "super_admin" } });
    expect(screen.getByText("Khác")).toBeTruthy();
  });
});
