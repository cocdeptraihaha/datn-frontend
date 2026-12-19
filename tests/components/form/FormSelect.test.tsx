import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import { APP_FIELD_CONTROL_CLASS } from "@/components/ui/field-control";
import FormSelect from "@/components/form/FormSelect";

afterEach(cleanup);

function RegisterHarness({ onValue }: { onValue: (value: string) => void }) {
  const { register, handleSubmit } = useForm<{ category_id: string }>({
    defaultValues: { category_id: "2" },
  });

  return (
    <form onSubmit={handleSubmit((values) => onValue(values.category_id))}>
      <FormSelect
        id="category-field"
        label="Danh mục"
        registration={register("category_id")}
      >
        <option value="">Chọn</option>
        <option value="1">Một</option>
        <option value="2">Hai</option>
      </FormSelect>
      <button type="submit">Gửi</button>
    </form>
  );
}

function ErrorHarness({ error }: { error?: string }) {
  const { register } = useForm<{ category_id: string }>();

  return (
    <FormSelect
      id="category-field"
      label="Danh mục"
      hint="Bắt buộc"
      error={error}
      registration={register("category_id")}
    >
      <option value="">Chọn</option>
    </FormSelect>
  );
}

describe("FormSelect shared field", () => {
  it("wires label, registration, field styling and submit value", async () => {
    const onValue = vi.fn();
    render(<RegisterHarness onValue={onValue} />);

    const select = screen.getByLabelText("Danh mục") as HTMLSelectElement;
    expect(select.tagName).toBe("SELECT");
    expect(select.id).toBe("category-field");
    expect(select.name).toBe("category_id");
    expect(select.value).toBe("2");
    expect(select.className).toBe(APP_FIELD_CONTROL_CLASS);

    fireEvent.change(select, { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi" }));

    await waitFor(() => expect(onValue).toHaveBeenCalledWith("1"));
  });

  it("renders hint, error and aria wiring only when the error exists", () => {
    const { rerender } = render(<ErrorHarness />);
    const select = screen.getByLabelText("Danh mục") as HTMLSelectElement;

    expect(select.getAttribute("aria-invalid")).toBeNull();
    expect(select.getAttribute("aria-describedby")).toBe("category-field-hint");
    expect(document.getElementById("category-field-error")).toBeNull();

    rerender(<ErrorHarness error="Danh mục không hợp lệ." />);

    expect(select.getAttribute("aria-invalid")).toBe("true");
    expect(select.getAttribute("aria-describedby")).toBe(
      "category-field-hint category-field-error",
    );
    const error = screen.getByText("Danh mục không hợp lệ.");
    expect(error.id).toBe("category-field-error");
    expect(error.getAttribute("role")).toBe("alert");
  });
});
