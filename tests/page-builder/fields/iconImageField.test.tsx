import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import { entitlementResponse } from "../../support/merchant-entitlements-fixture";
import api from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import IconImageField from "@/page-builder/fields/iconImageField";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
vi.mock("@/lib/image-compression", () => ({
  compressImageForUpload: vi.fn(),
}));
vi.mock("next/image", () => ({
  default: () => null,
}));

vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(),
);

const selectFile = async (file: File) => {
  const { container } = render(<IconImageField value={null} onChange={vi.fn()} />, { wrapper: QueryWrapper });
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  await waitFor(() => expect(input.disabled).toBe(false));
  fireEvent.change(input, { target: { files: [file] } });
};

const makeFile = (name: string, type: string, size: number) =>
  new File([new Uint8Array(size)], name, { type });

afterEach(cleanup);

describe("Puck icon upload", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue(entitlementResponse());
  });

  it("compresses a large source icon before the 2 MiB check and upload", async () => {
    const original = makeFile("large.png", "image/png", 2_200_000);
    const compressed = makeFile("large.webp", "image/webp", 500_000);
    vi.mocked(compressImageForUpload).mockResolvedValue(compressed);
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { id: 5, url: "https://cdn.example.com/large.webp", mime_type: "image/webp" } },
    });

    await selectFile(original);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(compressImageForUpload).toHaveBeenCalledWith(original);
    const form = vi.mocked(api.post).mock.calls[0][1] as FormData;
    expect((form.get("file") as File).name).toBe("large.webp");
  });

  it("rejects the compressed result when it is still over 2 MiB", async () => {
    const original = makeFile("large.png", "image/png", 2_200_000);
    vi.mocked(compressImageForUpload).mockResolvedValue(
      makeFile("large.webp", "image/webp", 2 * 1024 * 1024 + 1),
    );

    await selectFile(original);

    expect(await screen.findByText("Ảnh icon tối đa 2 MiB.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("still rejects unsupported source types before compression", async () => {
    const original = makeFile("icon.svg", "image/svg+xml", 10);

    await selectFile(original);

    expect(await screen.findByText("Chỉ hỗ trợ ảnh PNG, JPEG hoặc WebP.")).toBeTruthy();
    expect(compressImageForUpload).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
