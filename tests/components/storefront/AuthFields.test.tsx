import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AuthField, AuthNotice } from "@/components/storefront/AuthFields";

afterEach(cleanup);

describe("AuthFields", () => {
  it("uses tenant tokens for labels, icons, inputs and hints", () => {
    render(
      <AuthField
        label="Email"
        icon={<svg data-testid="field-icon" />}
        hint="Gợi ý"
        placeholder="ban@vidu.com"
      />,
    );

    const input = screen.getByLabelText("Email");
    expect(input.className).toContain("bg-tenant-surface");
    expect(input.className).toContain("text-tenant-foreground");
    expect(input.className).toContain("border-tenant-foreground/10");
    expect(input.className).toContain("placeholder:text-tenant-foreground/50");
    expect(input.className).not.toMatch(/slate-|gray-/);

    expect(screen.getByText("Email").className).toContain("text-tenant-foreground");
    expect(screen.getByTestId("field-icon").parentElement?.className).toContain(
      "text-tenant-foreground/50",
    );
    expect(screen.getByText("Gợi ý").className).toContain("sf-muted");
  });

  it("keeps semantic status colors for notices", () => {
    render(<AuthNotice tone="error">Có lỗi</AuthNotice>);

    expect(screen.getByRole("alert").className).toContain("border-rose-200/80");
    expect(screen.getByRole("alert").className).toContain("text-rose-700");
  });
});
