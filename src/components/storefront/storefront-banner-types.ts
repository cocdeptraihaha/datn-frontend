import type { StorefrontBanner } from "@/page-builder/types";

export interface StorefrontBannerComponentProps {
  banner: StorefrontBanner;
  shop: string;
  onDismiss: (id: string) => void;
}
