import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog, Modal, SaField } from "@/components/superadmin/ui";

afterEach(cleanup);

function FormModalHarness({
  onClose,
  onSubmit,
  blockEscape = false,
}: {
  onClose: () => void;
  onSubmit?: () => void;
  blockEscape?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Mở hộp thoại
      </button>
      {open ? (
        <Modal
          title="Hộp thoại thử"
          description="Mô tả"
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit?.();
            }}
          >
            <input
              aria-label="Trường đầu tiên"
              onKeyDown={(event) => {
                if (blockEscape && event.key === "Escape") event.preventDefault();
              }}
            />
            <button type="submit">Gửi</button>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

function StackedModalHarness({
  onCloseFirst,
  onCloseSecond,
}: {
  onCloseFirst: () => void;
  onCloseSecond: () => void;
}) {
  const [firstOpen, setFirstOpen] = useState(false);
  const [secondOpen, setSecondOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setFirstOpen(true)}>
        Mở tầng một
      </button>
      {firstOpen ? (
        <Modal
          title="Tầng một"
          onClose={() => {
            onCloseFirst();
            setFirstOpen(false);
          }}
        >
          <button type="button" onClick={() => setSecondOpen(true)}>
            Mở tầng hai
          </button>
          {secondOpen ? (
            <Modal
              title="Tầng hai"
              onClose={() => {
                onCloseSecond();
                setSecondOpen(false);
              }}
            >
              <input aria-label="Trường tầng hai" />
            </Modal>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}

describe("SaField", () => {
  it("associates the label with the control and renders the alert error by id", () => {
    render(
      <SaField htmlFor="sample-field" label="Tên mẫu" error="Bắt buộc.">
        <input id="sample-field" />
      </SaField>,
    );

    expect((screen.getByLabelText("Tên mẫu") as HTMLInputElement).id).toBe("sample-field");
    const error = screen.getByText("Bắt buộc.");
    expect(error.id).toBe("sample-field-error");
    expect(error.getAttribute("role")).toBe("alert");
  });

  it("omits the error paragraph when no error is provided", () => {
    const { container } = render(
      <SaField htmlFor="plain-field" label="Tên">
        <input id="plain-field" />
      </SaField>,
    );
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});

describe("Modal keyboard and focus behavior", () => {
  it("focuses the first field, restores the trigger on Escape, and never submits", () => {
    const onClose = vi.fn();
    const onSubmit = vi.fn();
    render(<FormModalHarness onClose={onClose} onSubmit={onSubmit} />);

    const trigger = screen.getByRole("button", { name: "Mở hộp thoại" });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Hộp thoại thử" });
    const field = screen.getByLabelText("Trường đầu tiên") as HTMLInputElement;
    expect(dialog.contains(field)).toBe(true);
    expect(document.activeElement).toBe(field);

    fireEvent.keyDown(field, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ignores Escape when another handler prevented the default", () => {
    const onClose = vi.fn();
    render(<FormModalHarness onClose={onClose} blockEscape />);

    fireEvent.click(screen.getByRole("button", { name: "Mở hộp thoại" }));
    const field = screen.getByLabelText("Trường đầu tiên");
    fireEvent.keyDown(field, { key: "Escape" });

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("closes only the topmost open modal on Escape", () => {
    const onCloseFirst = vi.fn();
    const onCloseSecond = vi.fn();
    render(
      <StackedModalHarness
        onCloseFirst={onCloseFirst}
        onCloseSecond={onCloseSecond}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Mở tầng một" }));
    fireEvent.click(screen.getByRole("button", { name: "Mở tầng hai" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(2);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCloseSecond).toHaveBeenCalledTimes(1);
    expect(onCloseFirst).not.toHaveBeenCalled();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCloseFirst).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps Escape and close requests inert while busy and uses the latest handler", () => {
    const onClose = vi.fn();
    const { container, rerender } = render(
      <Modal title="Đang bận" onClose={onClose} busy>
        <input aria-label="Trường bận" />
      </Modal>,
    );

    const field = screen.getByLabelText("Trường bận");
    fireEvent.keyDown(field, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    fireEvent.mouseDown(container.firstElementChild as Element);
    expect(onClose).not.toHaveBeenCalled();

    const nextOnClose = vi.fn();
    rerender(
      <Modal title="Đang bận" onClose={nextOnClose} busy={false}>
        <input aria-label="Trường bận" />
      </Modal>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(nextOnClose).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("respects ConfirmDialog busy closing and closes via Escape when idle", () => {
    const onCancel = vi.fn();
    const { rerender } = render(
      <ConfirmDialog title="Xác nhận" busy onCancel={onCancel} onConfirm={vi.fn()} />,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    expect(onCancel).not.toHaveBeenCalled();

    rerender(
      <ConfirmDialog
        title="Xác nhận"
        busy={false}
        onCancel={onCancel}
        onConfirm={vi.fn()}
      />,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
