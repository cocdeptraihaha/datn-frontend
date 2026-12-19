import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { APP_FIELD_CONTROL_CLASS } from "@/components/ui/field-control";
import { Textarea } from "@/components/ui/textarea";

afterEach(cleanup);

describe("Textarea", () => {
  it("keeps the default variant on the shared merchant-shell tokens", () => {
    render(<Textarea aria-label="default" />);
    const field = screen.getByLabelText("default");
    expect(field.tagName).toBe("TEXTAREA");
    expect(field.className).toContain("min-h-[80px]");
    expect(field.className).toContain("html:has(.admin-shell)");
  });

  it("renders the admin dialog field variant with caller classes merged", () => {
    render(<Textarea aria-label="field" variant="field" className="min-h-32" />);
    const field = screen.getByLabelText("field");
    expect(field.className).toContain("border-[var(--app-input)]");
    expect(field.className).toContain("focus:ring-[var(--app-focus)]");
    expect(field.className).toContain("min-h-32");
    expect(field.className).not.toContain("min-h-[80px]");
  });

  it("uses the shared field-control class for the adminField variant", () => {
    render(<Textarea aria-label="admin" variant="adminField" />);
    expect(screen.getByLabelText("admin").className).toBe(APP_FIELD_CONTROL_CLASS);
  });
});
