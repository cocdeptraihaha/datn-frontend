import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import FormTextarea from "@/components/form/FormTextarea";

afterEach(cleanup);

function RegisterHarness({ onValue }: { onValue: (value: string) => void }) {
  const { register, handleSubmit } = useForm<{ description: string }>({
    defaultValues: { description: "Ban đầu" },
  });

  return (
    <form onSubmit={handleSubmit((values) => onValue(values.description))}>
      <FormTextarea
        id="description-field"
        label="Mô tả"
        rows={3}
        placeholder="Nhập mô tả"
        registration={register("description")}
      />
      <button type="submit">Gửi</button>
    </form>
  );
}

function ErrorHarness({ error }: { error?: string }) {
  const { register } = useForm<{ description: string }>({
    defaultValues: { description: "0" },
  });

  return (
    <form>
      <FormTextarea
        id="description-field"
        label="Mô tả"
        hint="Tối đa 255 ký tự"
        error={error}
        registration={register("description")}
        textareaVariant="adminField"
      />
    </form>
  );
}

describe("FormTextarea shared field", () => {
  it("wires label, registration and submit value", async () => {
    const onValue = vi.fn();
    render(<RegisterHarness onValue={onValue} />);

    const textarea = screen.getByLabelText("Mô tả") as HTMLTextAreaElement;
    expect(textarea.id).toBe("description-field");
    expect(textarea.name).toBe("description");
    expect(textarea.rows).toBe(3);
    expect(textarea.placeholder).toBe("Nhập mô tả");
    expect(textarea.value).toBe("Ban đầu");

    fireEvent.change(textarea, { target: { value: "Mới" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi" }));

    await waitFor(() => expect(onValue).toHaveBeenCalledWith("Mới"));
  });

  it("renders hint, error and aria wiring only when the error exists", () => {
    const { rerender } = render(<ErrorHarness />);
    const textarea = screen.getByLabelText("Mô tả") as HTMLTextAreaElement;

    expect(textarea.getAttribute("aria-invalid")).toBeNull();
    expect(textarea.getAttribute("aria-describedby")).toBe(
      "description-field-hint",
    );
    expect(document.getElementById("description-field-error")).toBeNull();

    rerender(<ErrorHarness error="Mô tả quá dài." />);

    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(textarea.getAttribute("aria-describedby")).toBe(
      "description-field-hint description-field-error",
    );
    const error = screen.getByText("Mô tả quá dài.");
    expect(error.id).toBe("description-field-error");
    expect(error.getAttribute("role")).toBe("alert");
    expect(textarea.value).toBe("0");
  });
});
