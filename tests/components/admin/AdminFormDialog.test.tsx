import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminFormDialog from "@/components/admin/AdminFormDialog";

afterEach(cleanup);

function FocusHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Mở hộp thoại
      </button>
      {open ? (
        <AdminFormDialog
          titleId="focus-title"
          title="Hộp thoại"
          onClose={() => setOpen(false)}
        >
          <input id="focus-input" aria-label="Trường nhập" />
        </AdminFormDialog>
      ) : null}
    </div>
  );
}

describe("AdminFormDialog", () => {
  it("labels the dialog from its title and closes from the button or backdrop", () => {
    const onClose = vi.fn();
    const { container } = render(
      <AdminFormDialog
        titleId="sample-title"
        title="Tiêu đề"
        description="Mô tả"
        onClose={onClose}
      >
        <p>Nội dung</p>
      </AdminFormDialog>,
    );

    const dialog = screen.getByRole("dialog", { name: "Tiêu đề" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-labelledby")).toBe("sample-title");
    expect(screen.getByText("Mô tả")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.mouseDown(container.firstElementChild as Element);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("blocks backdrop, close-button and keyboard dismissal while busy", () => {
    const onClose = vi.fn();
    const { container } = render(
      <AdminFormDialog titleId="busy-title" title="Đang lưu" onClose={onClose} busy>
        <p>Nội dung</p>
      </AdminFormDialog>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    fireEvent.mouseDown(container.firstElementChild as Element);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("moves focus to the first field and restores it when Escape closes the dialog", () => {
    render(<FocusHarness />);
    const opener = screen.getByRole("button", { name: "Mở hộp thoại" });
    opener.focus();
    fireEvent.click(opener);

    const field = screen.getByLabelText("Trường nhập") as HTMLInputElement;
    expect(document.activeElement).toBe(field);

    fireEvent.keyDown(window, { key: "Enter" });
    expect(screen.getByRole("dialog")).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("ignores non-Escape keys and keeps the dialog open", () => {
    const onClose = vi.fn();
    render(
      <AdminFormDialog titleId="keys-title" title="Phím" onClose={onClose}>
        <p>Nội dung</p>
      </AdminFormDialog>,
    );

    fireEvent.keyDown(window, { key: "Tab" });
    fireEvent.keyDown(window, { key: "a" });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Phím" })).toBeTruthy();
  });

  it("can start with accessible dialog focus at the top instead of a lower field", () => {
    render(
      <AdminFormDialog
        titleId="top-focus-title"
        title="Xem xét yêu cầu"
        onClose={() => {}}
        initialFocus="dialog"
        panelClassName="max-h-[90vh] overflow-y-auto"
      >
        <input aria-label="Trường đầu" />
        <textarea aria-label="Lý do từ chối" />
      </AdminFormDialog>,
    );

    const dialog = screen.getByRole("dialog", { name: "Xem xét yêu cầu" });
    expect(document.activeElement).toBe(dialog);
    expect(dialog.scrollTop).toBe(0);
    expect(document.activeElement).not.toBe(
      screen.getByLabelText("Lý do từ chối"),
    );
  });

  it("keeps Tab and Shift+Tab inside the dialog focus cycle", () => {
    render(
      <AdminFormDialog titleId="trap-title" title="Bẫy tiêu điểm" onClose={() => {}}>
        <input aria-label="Trường nhập" />
      </AdminFormDialog>,
    );

    const dialog = screen.getByRole("dialog", { name: "Bẫy tiêu điểm" });
    const close = screen.getByRole("button", { name: "Đóng" });
    const input = screen.getByLabelText("Trường nhập");
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(input);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("keeps the shared panel shell when extra panel classes are provided", () => {
    render(
      <AdminFormDialog
        titleId="scroll-title"
        title="Cuộn"
        onClose={() => {}}
        panelClassName="max-h-[90vh] overflow-y-auto"
      >
        <p>Nội dung</p>
      </AdminFormDialog>,
    );

    const dialog = screen.getByRole("dialog", { name: "Cuộn" });
    expect(dialog.className).toContain("max-w-md");
    expect(dialog.className).toContain("max-h-[90vh]");
    expect(dialog.className).toContain("overflow-y-auto");
  });

  it("restores focus after closing through the close button", async () => {
    function ButtonHarness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Mở
          </button>
          {open ? (
            <AdminFormDialog
              titleId="button-focus-title"
              title="Đóng bằng nút"
              onClose={() => setOpen(false)}
            >
              <button type="button">Trong hộp thoại</button>
            </AdminFormDialog>
          ) : null}
        </div>
      );
    }

    render(<ButtonHarness />);
    const opener = screen.getByRole("button", { name: "Mở" });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("button", { name: "Trong hộp thoại" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(opener);
  });
});
