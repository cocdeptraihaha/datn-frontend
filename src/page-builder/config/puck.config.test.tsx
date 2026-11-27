import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { mediaField, puckConfig } from "./puck.config";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;

describe("mediaField", () => {
  beforeEach(() => {
    getRequest.mockReset();
  });

  it("loads media from the admin endpoint", async () => {
    getRequest.mockResolvedValue({
      data: {
        data: [
          {
            id: 1,
            url: "http://localhost:8000/storage/a.png",
            alt_text: "Ảnh A",
            path: "a.png",
            mime_type: "image/png",
          },
          {
            id: 2,
            url: "http://localhost:8000/storage/b.pdf",
            alt_text: "Tài liệu",
            path: "b.pdf",
            mime_type: "application/pdf",
          },
        ],
      },
    });

    const items = await mediaField.fetchList({ query: "" });

    expect(getRequest).toHaveBeenCalledWith(
      "/admin/media",
      expect.objectContaining({ params: expect.objectContaining({ per_page: 100 }) }),
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 1,
      label: "Ảnh A",
      url: "http://localhost:8000/storage/a.png",
    });
  });

  it("sends the search query to the media endpoint", async () => {
    getRequest.mockResolvedValue({
      data: {
        data: [
          { id: 2, url: "http://x/b.png", alt_text: null, path: "banner-hero.png", mime_type: "image/png" },
        ],
      },
    });

    const items = await mediaField.fetchList({ query: "banner" });

    expect(getRequest).toHaveBeenCalledWith(
      "/admin/media",
      expect.objectContaining({ params: expect.objectContaining({ search: "banner" }) }),
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: 2, label: "banner-hero.png" });
  });
});

type FieldLike = {
  type?: string;
  disallow?: string[];
  arrayFields?: Record<string, FieldLike>;
};

const componentFields = puckConfig.components as unknown as Record<
  string,
  { fields?: Record<string, FieldLike> }
>;

describe("puckConfig blocks", () => {
  it("registers every new block", () => {
    for (const type of [
      "GridSection",
      "ProductSearch",
      "FaqSection",
      "ImageGallery",
      "PromoBanner",
      "IconCard",
    ]) {
      expect(componentFields[type]).toBeTruthy();
    }
  });

  it("declares named grid slots and rejects nested grids", () => {
    const fields = componentFields.GridSection.fields ?? {};

    for (const column of ["column1", "column2", "column3", "column4"]) {
      expect(fields[column]?.type).toBe("slot");
      expect(fields[column]?.disallow).toContain("GridSection");
    }
  });

  it("exposes the icon image field on benefits and icon cards", () => {
    const benefitItems = componentFields.BenefitsSection.fields?.items;
    const iconCardFields = componentFields.IconCard.fields ?? {};

    expect(benefitItems?.arrayFields?.iconImage?.type).toBe("custom");
    expect(iconCardFields.iconImage?.type).toBe("custom");
  });
});