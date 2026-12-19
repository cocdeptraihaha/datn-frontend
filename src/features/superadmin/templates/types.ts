export type TemplateItem = {
  id: string | number;
  name?: string | null;
  slug?: string | null;
  industry?: string | null;
  description?: string | null;
  status?: string | null;
  is_default?: boolean | null;
  version?: number | string | null;
  required_plan_id?: number | null;
  data?: unknown;
  published_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type TemplateVersion = {
  version: string | number;
  note?: string | null;
  created_by?: string | number | null;
  created_at?: string | null;
};

export type TemplateActionKind = "publish" | "hide" | "set-default" | "delete";

export type TemplateForm = {
  name: string;
  slug: string;
  industry: string;
  description: string;
  dataJson: string;
};

export type TemplateDetail = TemplateItem & { versions?: TemplateVersion[] | null };

export const EMPTY_TEMPLATE_FORM: TemplateForm = {
  name: "",
  slug: "",
  industry: "",
  description: "",
  dataJson: "",
};

export const templateDateTime = (value?: string | null): string => {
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

export const templatePages = (data: unknown): Array<{ slug?: string; title?: string; page_type?: string }> => {
  if (!data || typeof data !== "object") return [];
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.pages)) {
    return record.pages
      .filter((page): page is Record<string, unknown> => Boolean(page) && typeof page === "object")
      .map((page) => ({
        slug: typeof page.slug === "string" ? page.slug : undefined,
        title: typeof page.title === "string" ? page.title : undefined,
        page_type: typeof page.page_type === "string" ? page.page_type : undefined,
      }));
  }
  return [
    {
      slug: typeof record.slug === "string" ? record.slug : "home",
      title: typeof record.title === "string" ? record.title : "Trang chủ",
      page_type: typeof record.page_type === "string" ? record.page_type : "home",
    },
  ];
};
