import type { StoreThemeKitId } from "@/page-builder/theme-kits";

export type WizardStep = 0 | 1 | 2 | 3 | 4;

export type ThemeSetupStatus = "idle" | "saving" | "publishing" | "done" | "error";

export type CreatedStore = {
  tenantId: string | null;
  storeName: string;
  slug: string;
  storeUrl: string;
  themeKitId: StoreThemeKitId;
};

export const WIZARD_STEPS = [
  { id: "info", label: "Thông tin" },
  { id: "theme", label: "Giao diện" },
  { id: "review", label: "Xem lại" },
  { id: "success", label: "Tạo shop" },
  { id: "plan", label: "Chọn gói" },
] as const;
