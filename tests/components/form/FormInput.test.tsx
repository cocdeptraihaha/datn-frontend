import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import FormFieldError from "@/components/admin/FormFieldError";
import { Input } from "@/components/ui/input";
import SharedFormFieldError from "@/components/form/FormFieldError";
import FormInput from "@/components/form/FormInput";

afterEach(cleanup);

function FieldHarness({ error }: { error?: string }) {
  const { register } = useForm<{ price: string }>({
    defaultValues: { price: "0" },
  });

  return (
    <form>
      <FormInput
        id="price-field"
        label="Giá"
        hint="Đơn vị VND"
        error={error}
        type="number"
        min={0}
        required
        placeholder="0"
        registration={register("price")}
        inputVariant="compact"
      />
    </form>
  );
}

function RegisterHarness({ onValue }: { onValue: (value: string) => void }) {
  const { register, handleSubmit } = useForm<{ name: string }>({
    defaultValues: { name: "Ban đầu" },
  });

  return (
    <form onSubmit={handleSubmit((values) => onValue(values.name))}>
      <FormInput id="name-field" label="Tên" registration={register("name")} />
      <button type="submit">Gửi</button>
    </form>
  );
}

describe("FormInput shared field", () => {
  it("wires label, registration and submit value", async () => {
    const onValue = vi.fn();
    render(<RegisterHarness onValue={onValue} />);

    const input = screen.getByLabelText("Tên") as HTMLInputElement;
    expect(input.id).toBe("name-field");
    expect(input.name).toBe("name");
    expect(input.value).toBe("Ban đầu");

    fireEvent.change(input, { target: { value: "Mới" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi" }));

    await waitFor(() => expect(onValue).toHaveBeenCalledWith("Mới"));
  });

  it("renders hint, error and aria wiring only when the error exists", () => {
    const { rerender } = render(<FieldHarness />);
    const input = screen.getByLabelText("Giá *") as HTMLInputElement;

    expect(input.id).toBe("price-field");
    expect(input.type).toBe("number");
    expect(input.min).toBe("0");
    expect(input.required).toBe(true);
    expect(input.placeholder).toBe("0");
    expect(input.value).toBe("0");
    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBe("price-field-hint");
    expect(document.getElementById("price-field-hint")?.textContent).toBe("Đơn vị VND");
    expect(document.getElementById("price-field-error")).toBeNull();
    expect(document.querySelector('label[for="price-field"]')?.className).toBe(
      "block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1",
    );

    rerender(<FieldHarness error="Giá không hợp lệ." />);

    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(
      "price-field-hint price-field-error",
    );
    const error = screen.getByText("Giá không hợp lệ.");
    expect(error.id).toBe("price-field-error");
    expect(error.getAttribute("role")).toBe("alert");
    expect(error.className).toBe("text-xs text-[var(--app-danger)]");
  });

  it("generates distinct stable ids when callers omit id", () => {
    function GeneratedIdHarness() {
      const { register } = useForm<{ first: string; second: string }>({
        defaultValues: { first: "", second: "" },
      });
      return (
        <form>
          <FormInput label="Một" registration={register("first")} />
          <FormInput label="Hai" registration={register("second")} />
        </form>
      );
    }

    const { rerender } = render(<GeneratedIdHarness />);
    const first = screen.getByLabelText("Một") as HTMLInputElement;
    const second = screen.getByLabelText("Hai") as HTMLInputElement;
    const firstId = first.id;

    expect(firstId).not.toBe("");
    expect(second.id).not.toBe("");
    expect(firstId).not.toBe(second.id);
    expect(document.querySelector(`label[for="${firstId}"]`)?.textContent).toBe("Một");
    expect(document.querySelector(`label[for="${second.id}"]`)?.textContent).toBe("Hai");

    rerender(<GeneratedIdHarness />);
    expect((screen.getByLabelText("Một") as HTMLInputElement).id).toBe(firstId);
  });

  it("keeps the default Input variant and adds compatible field variants", () => {
    render(
      <>
        <Input aria-label="default" />
        <Input aria-label="field" variant="field" className="font-semibold" />
        <Input aria-label="compact" variant="compact" />
      </>,
    );

    expect(screen.getByLabelText("default").className).toBe(
      "flex h-10 w-full rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] ring-offset-[var(--app-canvas)] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[var(--app-muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
    );
    expect(screen.getByLabelText("field").className).toBe(
      "w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)] font-semibold",
    );
    expect(screen.getByLabelText("compact").className).toBe(
      "w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]",
    );
  });

  it("keeps the admin error import path as the shared error component", () => {
    expect(FormFieldError).toBe(SharedFormFieldError);
  });
});
