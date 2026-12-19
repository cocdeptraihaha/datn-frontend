import { cleanup, render } from "@testing-library/react";
import { useForm, type FieldErrors } from "react-hook-form";
import { afterEach, describe, expect, it } from "vitest";
import type { ProductFormValues } from "@/lib/product-form-schema";
import ProductVariantRow from "@/features/admin/products/ProductVariantRow";

afterEach(cleanup);

const variant = {
  sku: "SKU-A",
  price: 100000,
  compare_at_price: null,
  stock_quantity: 5,
  attribute_value_ids: [],
};

function RowHarness({ errors }: { errors: FieldErrors<ProductFormValues> }) {
  const { register, setValue } = useForm<ProductFormValues>();

  return (
    <>
      <ProductVariantRow
        index={0}
        displayIndex={0}
        variant={variant}
        register={register}
        setValue={setValue}
        errors={errors}
        attributes={[]}
        onRemove={() => {}}
        stockLabel="Tồn kho"
        attributesLabel="Thuộc tính"
        imageField={null}
      />
      <ProductVariantRow
        index={1}
        displayIndex={1}
        variant={variant}
        register={register}
        setValue={setValue}
        errors={errors}
        attributes={[]}
        onRemove={() => {}}
        stockLabel="Tồn kho"
        attributesLabel="Thuộc tính"
        imageField={null}
      />
    </>
  );
}

describe("ProductVariantRow nested validation", () => {
  it("maps nested RHF variant errors to the matching row inputs only", () => {
    const errors = {
      variants: [
        {
          sku: { type: "server", message: "Mã SKU bị trùng." },
          price: { type: "server", message: "Giá bán không hợp lệ." },
        },
        {},
      ],
    } as unknown as FieldErrors<ProductFormValues>;

    render(<RowHarness errors={errors} />);

    const sku0 = document.getElementById("variant-0-sku") as HTMLInputElement;
    expect(sku0.name).toBe("variants.0.sku");
    expect(sku0.getAttribute("aria-invalid")).toBe("true");
    expect(sku0.getAttribute("aria-describedby")).toBe("variant-0-sku-error");
    const skuError = document.getElementById("variant-0-sku-error");
    expect(skuError?.textContent).toBe("Mã SKU bị trùng.");
    expect(skuError?.getAttribute("role")).toBe("alert");

    const price0 = document.getElementById("variant-0-price") as HTMLInputElement;
    expect(price0.name).toBe("variants.0.price");
    expect(price0.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById("variant-0-price-error")?.textContent).toBe(
      "Giá bán không hợp lệ.",
    );

    const stock0 = document.getElementById("variant-0-stock") as HTMLInputElement;
    expect(stock0.name).toBe("variants.0.stock_quantity");
    expect(stock0.getAttribute("aria-invalid")).toBeNull();

    const sku1 = document.getElementById("variant-1-sku") as HTMLInputElement;
    expect(sku1.name).toBe("variants.1.sku");
    expect(sku1.getAttribute("aria-invalid")).toBeNull();
    expect(sku1.getAttribute("aria-describedby")).toBeNull();
    expect(document.getElementById("variant-1-sku-error")).toBeNull();

    const price1 = document.getElementById("variant-1-price") as HTMLInputElement;
    expect(price1.name).toBe("variants.1.price");
    expect(price1.getAttribute("aria-invalid")).toBeNull();
  });
});
