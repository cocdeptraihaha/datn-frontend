export type FeatureFlag = {
  id: number;
  key?: string | null;
  name?: string | null;
  description?: string | null;
  default_enabled?: boolean | null;
  is_active?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type FlagForm = {
  key: string;
  name: string;
  description: string;
  defaultEnabled: boolean;
  isActive: boolean;
};

export const EMPTY_FLAG_FORM: FlagForm = {
  key: "",
  name: "",
  description: "",
  defaultEnabled: false,
  isActive: true,
};

export const featureFlagDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

export function flagToForm(flag: FeatureFlag | null): FlagForm {
  if (!flag) return { ...EMPTY_FLAG_FORM };
  return {
    key: flag.key || "",
    name: flag.name || "",
    description: flag.description || "",
    defaultEnabled: Boolean(flag.default_enabled),
    isActive: flag.is_active !== false,
  };
}
