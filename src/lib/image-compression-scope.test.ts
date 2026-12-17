// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("image compression upload scope", () => {
  it("leaves order proof uploads on the raw file path", () => {
    const source = readFileSync(
      fileURLToPath(
        new URL("../app/(app)/admin/orders/[identifier]/page.tsx", import.meta.url),
      ),
      "utf8",
    );

    expect(source).not.toContain("compressImageForUpload");
    expect(source).toContain("mediaData.append('file', file)");
  });
});
