import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import FormCheckbox from "@/components/form/FormCheckbox";

afterEach(cleanup);

function RegisterHarness({ onValue }: { onValue: (value: boolean) => void }) {
  const { register, handleSubmit } = useForm<{ hasVariants: boolean }>({
    defaultValues: { hasVariants: false },
  });

  return (
    <form onSubmit={handleSubmit((values) => onValue(values.hasVariants))}>
      <FormCheckbox
        id="has-variants"
        label="Có biến thể"
        registration={register("hasVariants")}
      />
      <button type="submit">Gửi</button>
    </form>
  );
}

function ErrorHarness({ error }: { error?: string }) {
  const { register } = useForm<{ hasVariants: boolean }>();

  return (
    <FormCheckbox
      id="has-variants"
      label="Có biến thể"
      error={error}
      registration={register("hasVariants")}
    />
  );
}

describe("FormCheckbox shared field", () => {
  it("wires label, registration, inline layout classes and submit value", async () => {
    const onValue = vi.fn();
    render(<RegisterHarness onValue={onValue} />);

    const checkbox = screen.getByLabelText("Có biến thể") as HTMLInputElement;
    expect(checkbox.type).toBe("checkbox");
    expect(checkbox.id).toBe("has-variants");
    expect(checkbox.name).toBe("hasVariants");
    expect(checkbox.checked).toBe(false);
    expect(checkbox.className).toContain("border-[var(--app-input)]");
    expect(checkbox.closest("label")?.className).toBe(
      "flex items-center gap-2 cursor-pointer text-xs font-semibold text-[var(--app-card-foreground)]",
    );

    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "Gửi" }));

    await waitFor(() => expect(onValue).toHaveBeenCalledWith(true));
  });

  it("renders an alert error and aria wiring only when the error exists", () => {
    const { rerender } = render(<ErrorHarness />);
    const checkbox = screen.getByLabelText("Có biến thể") as HTMLInputElement;

    expect(checkbox.getAttribute("aria-invalid")).toBeNull();
    expect(checkbox.getAttribute("aria-describedby")).toBeNull();
    expect(document.getElementById("has-variants-error")).toBeNull();

    rerender(<ErrorHarness error="Cần chọn biến thể." />);

    expect(checkbox.getAttribute("aria-invalid")).toBe("true");
    expect(checkbox.getAttribute("aria-describedby")).toBe("has-variants-error");
    const error = screen.getByText("Cần chọn biến thể.");
    expect(error.id).toBe("has-variants-error");
    expect(error.getAttribute("role")).toBe("alert");
  });
});
