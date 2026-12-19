import { describe, expect, it, vi } from "vitest";
import { sitePageRenderConfig } from "@/page-builder/config/render.config";

vi.mock("@/page-builder/extra/config", () => {
  throw new Error("renderer must not import editor component config");
});
vi.mock("@/page-builder/extra/presets", () => {
  throw new Error("renderer must not import editor presets");
});
vi.mock("@/page-builder/extra/fields", () => {
  throw new Error("renderer must not import editor fields");
});

describe("site render config boundary", () => {
  it("builds the public renderer config without editor-only modules", () => {
    expect(sitePageRenderConfig.components?.HeroSection).toBeTruthy();
    expect(sitePageRenderConfig.components?.CampaignBanner).toBeTruthy();
    expect(sitePageRenderConfig.components?.FaqCategories).toBeTruthy();
  });
});
