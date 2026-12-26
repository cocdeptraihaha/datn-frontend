import type { Field } from "@puckeditor/core";
import type { HeadingTypographyProps, TextTypographyProps, TextHeadingLevel } from "@/page-builder/types";

const sizeOptions = [
  { label: "Theo thiết kế mặc định", value: "auto" },
  { label: "Nhỏ", value: "sm" },
  { label: "Vừa", value: "md" },
  { label: "Lớn", value: "lg" },
  { label: "Rất lớn", value: "xl" },
];

const weightOptions = [
  { label: "Theo thiết kế mặc định", value: "auto" },
  { label: "Thường", value: "normal" },
  { label: "Vừa", value: "medium" },
  { label: "Đậm vừa", value: "semibold" },
  { label: "Đậm", value: "bold" },
  { label: "Rất đậm", value: "extrabold" },
];

export const headingTypographyFields: Record<keyof HeadingTypographyProps, Field> = {
  headingLevel: {
    type: "select",
    label: "Cấp tiêu đề (ngữ nghĩa)",
    options: [
      { label: "Theo thiết kế mặc định", value: "auto" },
      { label: "H1 – Tiêu đề chính (một mỗi trang)", value: "h1" },
      { label: "H2 – Tiêu đề mục", value: "h2" },
      { label: "H3 – Tiêu đề phụ", value: "h3" },
      { label: "H4 – Mục con", value: "h4" },
    ],
  },
  headingSize: { type: "select", label: "Cỡ chữ tiêu đề (tự co theo màn hình)", options: sizeOptions },
  headingWeight: { type: "select", label: "Độ đậm tiêu đề", options: weightOptions },
};

export const textTypographyFields: Record<keyof TextTypographyProps, Field> = {
  ...headingTypographyFields,
  bodySize: { type: "select", label: "Cỡ chữ nội dung", options: sizeOptions },
  bodyWeight: { type: "select", label: "Độ đậm nội dung", options: weightOptions },
  textAlignment: {
    type: "select",
    label: "Căn lề văn bản",
    options: [
      { label: "Trái", value: "left" },
      { label: "Giữa", value: "center" },
      { label: "Phải", value: "right" },
    ],
  },
};

export const headingTypographyDefaults = (headingLevel: TextHeadingLevel): Required<HeadingTypographyProps> => ({
  headingLevel,
  headingSize: "auto",
  headingWeight: "auto",
});

export const textTypographyDefaults = (headingLevel: TextHeadingLevel): Required<TextTypographyProps> => ({
  ...headingTypographyDefaults(headingLevel),
  bodySize: "auto",
  bodyWeight: "auto",
  textAlignment: "left",
});

// Resolve only known keys. Saved legacy/invalid values cannot inject styles or HTML.
const headingSizes: Readonly<Record<string, string>> = {
  sm: "text-base sm:text-lg",
  md: "text-xl sm:text-2xl",
  lg: "text-2xl sm:text-3xl",
  xl: "text-3xl sm:text-4xl lg:text-5xl",
};
const bodySizes: Readonly<Record<string, string>> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-base sm:text-lg",
  xl: "text-lg sm:text-xl",
};
const weights: Readonly<Record<string, string>> = {
  normal: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
  bold: "font-bold",
  extrabold: "font-extrabold",
};
const alignments: Readonly<Record<string, string>> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};
const resolve = (map: Readonly<Record<string, string>>, key: unknown, fallback: string): string =>
  typeof key === "string" && Object.hasOwn(map, key) ? map[key] : fallback;

export const resolveHeadingLevel = (level: unknown, fallback: TextHeadingLevel): TextHeadingLevel =>
  level === "h1" || level === "h2" || level === "h3" || level === "h4" ? level : fallback;

export const headingTypographyClassName = (
  props: HeadingTypographyProps,
  defaults: { size: string; weight: string },
): string =>
  [resolve(headingSizes, props.headingSize, defaults.size), resolve(weights, props.headingWeight, defaults.weight)].join(" ");

export const bodyTypographyClassName = (
  props: TextTypographyProps,
  defaults: { size: string; weight?: string },
): string =>
  [resolve(bodySizes, props.bodySize, defaults.size), resolve(weights, props.bodyWeight, defaults.weight ?? "")].filter(Boolean).join(" ");

export const textAlignmentClassName = (alignment?: unknown, fallback = ""): string =>
  resolve(alignments, alignment, fallback);
