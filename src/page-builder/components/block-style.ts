import type { Field } from "@puckeditor/core";
import { themeKeys, themeKeyLabels } from "@/page-builder/theme";
import type {
  BlockAlignment,
  BlockColor,
  BlockSize,
  BlockSpacing,
  BlockStyleProps,
  BlockVisibility,
} from "@/page-builder/types";

export const blockSpacingOptions: { label: string; value: BlockSpacing }[] = [
  { label: "Không", value: "none" },
  { label: "Nhỏ", value: "sm" },
  { label: "Vừa", value: "md" },
  { label: "Lớn", value: "lg" },
];

export const blockAlignmentOptions: { label: string; value: BlockAlignment }[] = [
  { label: "Trái", value: "left" },
  { label: "Giữa", value: "center" },
  { label: "Phải", value: "right" },
];

export const blockSizeOptions: { label: string; value: BlockSize }[] = [
  { label: "Vừa", value: "md" },
  { label: "Nhỏ", value: "sm" },
  { label: "Lớn", value: "lg" },
];

export const blockColorOptions: { label: string; value: BlockColor }[] = [
  { label: "Mặc định", value: "default" },
  ...themeKeys.map((key) => ({ label: themeKeyLabels[key], value: key })),
];

const visibilityYesNoOptions = [
  { label: "Hiện", value: true },
  { label: "Ẩn", value: false },
];

export const blockStyleDefaults = (): Required<BlockStyleProps> => ({
  spacing: "none",
  alignment: "left",
  size: "md",
  color: "default",
  visibility: { mobile: true, tablet: true, desktop: true },
});

export const blockStyleFields: Record<keyof BlockStyleProps, Field> = {
  spacing: {
    type: "select",
    label: "Khoảng cách",
    options: blockSpacingOptions,
  },
  alignment: {
    type: "select",
    label: "Căn chỉnh",
    options: blockAlignmentOptions,
  },
  size: {
    type: "select",
    label: "Kích thước",
    options: blockSizeOptions,
  },
  color: {
    type: "select",
    label: "Màu khối (theo bảng màu cửa hàng)",
    options: blockColorOptions,
  },
  visibility: {
    type: "object",
    label: "Hiển thị theo thiết bị",
    objectFields: {
      mobile: { type: "select", label: "Điện thoại", options: visibilityYesNoOptions },
      tablet: { type: "select", label: "Máy tính bảng", options: visibilityYesNoOptions },
      desktop: { type: "select", label: "Máy tính", options: visibilityYesNoOptions },
    },
  },
};

const spacingClass: Record<BlockSpacing, string> = {
  none: "",
  sm: "p-3",
  md: "p-5",
  lg: "p-8",
};

const alignmentClass: Record<BlockAlignment, string> = {
  left: "",
  center: "text-center",
  right: "text-right",
};

const sizeClass: Record<BlockSize, string> = {
  sm: "text-sm [zoom:0.9]",
  md: "",
  lg: "text-lg [zoom:1.1]",
};

/** Tints use the shop palette CSS variables resolved on the storefront/preview root. */
const colorClass: Record<BlockColor, string> = {
  default: "",
  primary: "bg-tenant-primary/10",
  accent: "bg-tenant-accent/10",
  background: "bg-tenant-background",
  surface: "bg-tenant-surface",
  foreground: "bg-tenant-foreground/10",
};

const visibilityClass = (visibility?: BlockVisibility): string => {
  if (!visibility) {
    return "";
  }

  const classes: string[] = [];

  if (visibility.mobile === false) {
    classes.push("max-sm:hidden");
  }
  if (visibility.tablet === false) {
    classes.push("sm:max-lg:hidden");
  }
  if (visibility.desktop === false) {
    classes.push("lg:hidden");
  }

  return classes.join(" ");
};

/**
 * Resolves the shared per-block controls into Tailwind classes. Defaults render
 * no extra classes so existing product detail blocks keep their current look.
 */
export const blockStyleClassName = (props?: BlockStyleProps | null): string => {
  if (!props) {
    return "";
  }

  return [
    spacingClass[props.spacing ?? "none"],
    alignmentClass[props.alignment ?? "left"],
    sizeClass[props.size ?? "md"],
    colorClass[props.color ?? "default"],
    visibilityClass(props.visibility),
  ]
    .filter(Boolean)
    .join(" ");
};
