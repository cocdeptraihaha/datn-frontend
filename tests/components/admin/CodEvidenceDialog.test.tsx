import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import CodEvidenceDialog from "@/components/admin/CodEvidenceDialog";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const openDialog = (props: {
  kind?: "collection" | "remittance";
  defaultAmountDong?: number;
  onClose?: () => void;
  onConfirm?: (payload: { reference: string | null; amountDong: number }) => Promise<void>;
} = {}) => {
  const onClose: () => void = props.onClose ?? vi.fn();
  const onConfirm: (payload: {
    reference: string | null;
    amountDong: number;
  }) => Promise<void> = props.onConfirm ?? vi.fn().mockResolvedValue(undefined);
  render(
    <CodEvidenceDialog
      kind={props.kind ?? "collection"}
      defaultAmountDong={props.defaultAmountDong ?? 360000}
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );
  return { onClose, onConfirm };
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.resetAllMocks();
});

describe("CodEvidenceDialog", () => {
  it("shows collection copy, formatted default amount and cancels without writing", async () => {
    const { onClose, onConfirm } = openDialog();

    expect(screen.getByText("Ghi nhận khách đã trả tiền")).toBeTruthy();
    expect(
      (screen.getByLabelText("Số tiền khách đã trả (VND)") as HTMLInputElement).value,
    ).toBe("360.000");
    expect(screen.queryByText(/chưa đánh dấu đơn đã thanh toán/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.mouseDown(screen.getByRole("dialog").parentElement as Element);
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("confirms remittance evidence with trimmed reference and numeric amount", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const { onClose } = openDialog({
      kind: "remittance",
      defaultAmountDong: 250000,
      onConfirm,
    });

    expect(screen.getByText("Ghi nhận shop đã nhận tiền")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Mã chứng từ shop/), {
      target: { value: "  BANK-1  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    await waitFor(() =>
      expect(onConfirm).toHaveBeenCalledWith({
        reference: "BANK-1",
        amountDong: 250000,
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("sends a null reference when optional reference is blank", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    openDialog({ onConfirm });

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    await waitFor(() =>
      expect(onConfirm).toHaveBeenCalledWith({
        reference: null,
        amountDong: 360000,
      }),
    );
  });

  it("rejects malformed amounts inline and keeps the dialog open", async () => {
    const onConfirm = vi.fn();
    const { onClose } = openDialog({ onConfirm });

    fireEvent.change(screen.getByLabelText("Số tiền khách đã trả (VND)"), {
      target: { value: "abc" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    expect(await screen.findByText(/Số tiền phải là số nguyên VND không âm/)).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("ignores repeated submit, blocks close while pending and closes once on success", async () => {
    let resolveConfirm: (value: unknown) => void = () => {};
    const onConfirm = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        resolveConfirm = resolve;
      }),
    );
    const { onClose } = openDialog({ onConfirm });

    const dialog = screen.getByRole("dialog");
    const form = dialog.querySelector("form") as HTMLFormElement;
    fireEvent.submit(form);
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Đang lưu..." })).toBeTruthy(),
    );
    fireEvent.submit(form);
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    fireEvent.mouseDown(dialog.parentElement as Element);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(
      (within(dialog).getByRole("button", { name: "Đang lưu..." }) as HTMLButtonElement).disabled,
    ).toBe(true);

    resolveConfirm(undefined);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("maps server field errors, keeps entered values and retries after failure", async () => {
    const onConfirm = vi
      .fn()
      .mockRejectedValueOnce({
        response: {
          status: 422,
          data: {
            message: "Dữ liệu COD không hợp lệ",
            errors: {
              amount_dong: ["Số tiền vượt quá giới hạn."],
              reference: ["Mã chứng từ đã được dùng."],
            },
          },
        },
      })
      .mockResolvedValueOnce(undefined);
    const { onClose } = openDialog({ onConfirm });

    fireEvent.change(screen.getByLabelText(/Mã\/biên nhận shipper/), {
      target: { value: "COURIER-9" },
    });
    fireEvent.change(screen.getByLabelText("Số tiền khách đã trả (VND)"), {
      target: { value: "350000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    expect(await screen.findByText("Số tiền vượt quá giới hạn.")).toBeTruthy();
    expect(screen.getByText("Mã chứng từ đã được dùng.")).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("Dữ liệu COD không hợp lệ");
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      (screen.getByLabelText(/Mã\/biên nhận shipper/) as HTMLInputElement).value,
    ).toBe("COURIER-9");
    expect(
      (screen.getByLabelText("Số tiền khách đã trả (VND)") as HTMLInputElement).value,
    ).toBe("350000");
    expect(
      (screen.getByRole("button", { name: "Xác nhận" }) as HTMLButtonElement).disabled,
    ).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onConfirm).toHaveBeenLastCalledWith({
      reference: "COURIER-9",
      amountDong: 350000,
    });
  });

  it("keeps generic errors readable, retains values and stays open", async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error("network"));
    const { onClose } = openDialog({ onConfirm });

    fireEvent.change(screen.getByLabelText(/Mã\/biên nhận shipper/), {
      target: { value: "COURIER-10" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Không thể ghi nhận sự kiện COD"),
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      (screen.getByLabelText(/Mã\/biên nhận shipper/) as HTMLInputElement).value,
    ).toBe("COURIER-10");
  });
});
