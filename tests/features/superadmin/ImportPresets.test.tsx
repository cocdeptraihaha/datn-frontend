import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ImportPresets from "@/features/superadmin/templates/ImportPresets";
import api from "@/lib/api";
vi.mock("@/lib/api", () => ({
  default: { post: vi.fn().mockResolvedValue({}) },
}));
afterEach(() => {
  vi.restoreAllMocks();
});
describe("ImportPresets", () => {
  it("imports 12 presets", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const onDone = vi.fn();
    render(<ImportPresets rows={[{ slug: "puck-fashion" }]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: /Nhập mẫu có sẵn/i }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.post).toHaveBeenCalledTimes(12);
  });
});
