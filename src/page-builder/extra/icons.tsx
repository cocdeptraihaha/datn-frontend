import {
  Clock,
  Globe,
  Heart,
  Leaf,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Truck,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const contentIconOptions: { value: string; label: string }[] = [
  { value: "map-pin", label: "Địa điểm" },
  { value: "phone", label: "Điện thoại" },
  { value: "mail", label: "Email" },
  { value: "clock", label: "Thời gian" },
  { value: "message", label: "Tin nhắn" },
  { value: "store", label: "Cửa hàng" },
  { value: "globe", label: "Trang web" },
  { value: "truck", label: "Giao hàng" },
  { value: "shield", label: "Bảo vệ" },
  { value: "heart", label: "Yêu thích" },
  { value: "leaf", label: "Tự nhiên" },
  { value: "package", label: "Đóng gói" },
  { value: "star", label: "Nổi bật" },
  { value: "users", label: "Cộng đồng" },
  { value: "sparkles", label: "Sáng tạo" },
];

const iconMap: Record<string, LucideIcon> = {
  "map-pin": MapPin,
  phone: Phone,
  mail: Mail,
  clock: Clock,
  message: MessageCircle,
  store: Store,
  globe: Globe,
  truck: Truck,
  shield: ShieldCheck,
  heart: Heart,
  leaf: Leaf,
  package: Package,
  star: Star,
  users: Users,
  sparkles: Sparkles,
};

export function ContentIcon({
  name,
  className,
}: {
  name?: string;
  className?: string;
}) {
  const Icon = iconMap[name ?? ""] ?? Sparkles;

  return <Icon className={className ?? "h-5 w-5"} aria-hidden />;
}
