import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModalOverlay } from "@/components/ui/ModalOverlay";

afterEach(() => cleanup());

describe("ModalOverlay", () => {
  it("closes when the backdrop itself is pressed", () => {
    const onClose = vi.fn();
    const { container } = render(
      <ModalOverlay onClose={onClose}>
        <div>panel</div>
      </ModalOverlay>,
    );

    fireEvent.mouseDown(container.firstElementChild as Element);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ignores presses that start inside the panel", () => {
    const onClose = vi.fn();
    render(
      <ModalOverlay onClose={onClose}>
        <div>
          <button type="button">Bên trong</button>
        </div>
      </ModalOverlay>,
    );

    fireEvent.mouseDown(screen.getByRole("button", { name: "Bên trong" }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
