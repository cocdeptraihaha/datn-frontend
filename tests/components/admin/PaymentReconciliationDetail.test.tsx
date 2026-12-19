import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import PaymentReconciliationDetail from "@/components/admin/PaymentReconciliationDetail";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "patch"]),
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.get).mockReset();
  vi.mocked(api.patch).mockReset();
});

beforeEach(() => {
  vi.mocked(api.get).mockResolvedValue({
    data: {
      data: {
        id: 5,
        status: "open",
        issue: "underpaid",
        expected_dong: 100000,
        received_dong: 90000,
      },
    },
  } as never);
});

function DetailHarness({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <QueryWrapper>
      <button type="button" onClick={() => setOpen(true)}>
        Mở chi tiết
      </button>
      {open ? (
        <PaymentReconciliationDetail
          reconciliationId={5}
          tenantId="shop-a"
          canUpdate={false}
          canWrite={false}
          canManageStaff={false}
          onClose={() => {
            setOpen(false);
            onClose();
          }}
          onUpdated={() => {}}
        />
      ) : null}
    </QueryWrapper>
  );
}

describe("PaymentReconciliationDetail dialog", () => {
  it("focuses the dialog, labels it, and restores focus when Escape closes it", async () => {
    const onClose = vi.fn();
    render(<DetailHarness onClose={onClose} />);

    const opener = screen.getByRole("button", { name: "Mở chi tiết" });
    opener.focus();
    fireEvent.click(opener);

    const dialog = await screen.findByRole("dialog", { name: "Chi tiết đối soát #5" });
    await waitFor(() => expect(document.activeElement).toBe(dialog));
    expect(await screen.findByText("Thiếu tiền")).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});
