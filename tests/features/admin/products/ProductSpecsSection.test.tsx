import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createEmptyProductForm,
  type ProductFormValues,
} from "@/lib/product-form-schema";
import ProductSpecsSection from "@/features/admin/products/ProductSpecsSection";

vi.mock("@/components/admin/ProductSpecTemplateControls", () => ({
  default: ({ children }: { children?: ReactNode }) => children ?? null,
}));

afterEach(cleanup);

function SpecsHarness({ onRemove }: { onRemove: (index: number) => void }) {
  const form = useForm<ProductFormValues>({
    defaultValues: createEmptyProductForm(),
  });
  const { fields } = useFieldArray({ control: form.control, name: "specs" });
  const watchedSpecs = useWatch({ control: form.control, name: "specs" }) ?? [];

  return (
    <ProductSpecsSection
      form={form}
      fields={fields}
      watchedSpecs={watchedSpecs}
      onAdd={() => {}}
      onRemove={onRemove}
    />
  );
}

describe("ProductSpecsSection", () => {
  it("labels each remove-spec button with its row index and keeps removal behavior", () => {
    const onRemove = vi.fn();
    render(<SpecsHarness onRemove={onRemove} />);

    const removeFirst = screen.getByRole("button", { name: "Xóa thông số 1" });
    const removeSecond = screen.getByRole("button", { name: "Xóa thông số 2" });
    expect(removeFirst).toBeTruthy();
    expect(screen.getByLabelText("Mã thông số 1")).toBeTruthy();
    expect(screen.getByLabelText("Giá trị thông số 2")).toBeTruthy();

    fireEvent.click(removeSecond);
    expect(onRemove).toHaveBeenCalledWith(1);
  });
});
