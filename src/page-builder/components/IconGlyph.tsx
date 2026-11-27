import Image from "next/image";
import {
  CreditCard,
  Headphones,
  Heart,
  Leaf,
  Package,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { MediaValue } from "@/page-builder/types";

export const iconPresets: Record<string, { label: string; Icon: LucideIcon }> = {
  truck: { label: "Giao hàng", Icon: Truck },
  shield: { label: "Bảo hành", Icon: ShieldCheck },
  refresh: { label: "Đổi trả", Icon: RefreshCw },
  headphones: { label: "Hỗ trợ", Icon: Headphones },
  sparkles: { label: "Nổi bật", Icon: Sparkles },
  star: { label: "Đánh giá", Icon: Star },
  heart: { label: "Yêu thích", Icon: Heart },
  package: { label: "Đóng gói", Icon: Package },
  "credit-card": { label: "Thanh toán", Icon: CreditCard },
  leaf: { label: "Tự nhiên", Icon: Leaf },
};

export const iconPresetOptions = Object.entries(iconPresets).map(([value, preset]) => ({
  value,
  label: preset.label,
}));

export function IconGlyph({ icon, className }: { icon?: string; className?: string }) {
  const Icon = iconPresets[icon ?? ""]?.Icon ?? Sparkles;

  return <Icon className={className ?? "h-5 w-5"} aria-hidden />;
}

export function IconMedia({
  icon,
  iconImage,
  alt,
  className,
}: {
  icon?: string;
  iconImage?: MediaValue | null;
  alt?: string;
  className?: string;
}) {
  const url = iconImage?.media?.url;

  if (url) {
    return (
      <Image
        src={url}
        alt={iconImage?.alt || alt || ""}
        width={48}
        height={48}
        unoptimized
        className={className ?? "h-10 w-10 object-contain"}
      />
    );
  }

  return <IconGlyph icon={icon} className={className ?? "h-5 w-5"} />;
}