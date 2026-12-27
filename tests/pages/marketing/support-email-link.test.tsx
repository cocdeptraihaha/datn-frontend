import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SupportEmailLink from "@/components/SupportEmailLink";
import { supportContactAddress, supportMailto } from "@/lib/support-contact";

vi.mock("@/lib/api", () => ({ getApiBaseUrl: () => "https://api.test/api" }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const response = (email: string) => new Response(JSON.stringify({ support_email: email }));

describe("Public platform support contact", () => {
  it("reads the configured contact anonymously and refreshes on focus", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(response("help@example.com"))
      .mockResolvedValueOnce(response("new@example.com"));
    render(<SupportEmailLink />);
    expect((await screen.findByRole("link", { name: "help@example.com" })).getAttribute("href")).toBe("mailto:help@example.com");
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/api/platform/support-contact", expect.objectContaining({ credentials: "omit", cache: "no-store" }));
    act(() => { window.dispatchEvent(new Event("focus")); });
    expect((await screen.findByRole("link", { name: "new@example.com" })).getAttribute("href")).toBe("mailto:new@example.com");
    expect(screen.queryByRole("link", { name: "help@example.com" })).toBeNull();
  });

  it("does not invent a recipient when the endpoint fails or gives malformed contact data", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(response("javascript:alert(1)"));
    render(<SupportEmailLink label="Liên hệ hỗ trợ" />);
    await act(async () => {});
    expect(screen.getByText("Email hỗ trợ chưa khả dụng.")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("encodes reserved characters and rejects control-character injection", () => {
    expect(supportContactAddress("help\n@example.com")).toBeNull();
    expect(supportMailto("help+team@example.com")).toBe("mailto:help%2Bteam@example.com");
    expect(supportMailto("help?bcc=other@example.com")).not.toContain("?bcc=");
  });
});
