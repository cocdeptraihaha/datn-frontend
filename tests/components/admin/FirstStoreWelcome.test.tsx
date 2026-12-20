import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import FirstStoreWelcome from "@/components/admin/FirstStoreWelcome";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

const get = api.get as unknown as Mock;

const renderWelcome = () =>
  render(
    <QueryWrapper>
      <FirstStoreWelcome />
    </QueryWrapper>,
  );

afterEach(cleanup);

beforeEach(() => {
  get.mockReset();
});

describe("FirstStoreWelcome", () => {
  it("points trial-eligible new owners straight to create-store", async () => {
    get.mockResolvedValue({
      data: { data: { status: "none", can_create_store: false, trial_available: true } },
    });

    renderWelcome();

    const link = await screen.findByRole("link", { name: /Tạo cửa hàng đầu tiên/ });
    expect(link.getAttribute("href")).toBe("/auth/create-store");
  });

  it("keeps expired accounts pointed at /subscription", async () => {
    get.mockResolvedValue({
      data: {
        data: {
          status: "expired",
          can_create_store: false,
          trial_available: false,
        },
      },
    });

    renderWelcome();

    const link = await screen.findByRole("link", { name: /Tạo cửa hàng đầu tiên/ });
    expect(link.getAttribute("href")).toBe("/subscription");
  });
});
