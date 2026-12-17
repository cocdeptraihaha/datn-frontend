import type { ProductSpecRowSetting } from "@/page-builder/types";

export type SpecEntry = {
  key: string;
  label: string;
  value: string;
};

export type ResolvedSpecRow = SpecEntry & {
  group: string;
};

export type SpecGroup = {
  group: string;
  rows: ResolvedSpecRow[];
};

const stringifySpecValue = (value: unknown): string => {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

export const normalizeSpecEntries = (specs: unknown): SpecEntry[] => {
  if (!specs) {
    return [];
  }

  if (Array.isArray(specs)) {
    const entries: SpecEntry[] = [];
    for (const item of specs) {
      if (!item || typeof item !== "object") {
        continue;
      }
      const record = item as Record<string, unknown>;
      const key = String(record.key ?? record.name ?? record.label ?? "").trim();
      if (!key) {
        continue;
      }
      const label = String(record.label ?? record.name ?? key);
      entries.push({ key, label, value: stringifySpecValue(record.value) });
    }
    return entries;
  }

  if (typeof specs === "object") {
    return Object.entries(specs as Record<string, unknown>).map(([key, value]) => ({
      key,
      label: key,
      value: stringifySpecValue(value),
    }));
  }

  return [];
};

export const buildSpecRows = (
  specs: unknown,
  settings?: ProductSpecRowSetting[] | null,
): ResolvedSpecRow[] => {
  const entries = normalizeSpecEntries(specs);
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const configured = Array.isArray(settings)
    ? settings.filter((setting) => setting && typeof setting.key === "string" && setting.key.trim() !== "")
    : [];
  const configuredKeys = new Set(configured.map((setting) => setting.key));
  const rows: ResolvedSpecRow[] = [];

  for (const setting of configured) {
    if (setting.hidden) {
      continue;
    }
    const entry = byKey.get(setting.key);
    if (!entry) {
      continue;
    }
    rows.push({
      ...entry,
      label: setting.label?.trim() || entry.label,
      group: setting.group?.trim() || "Thông số chung",
    });
  }

  for (const entry of entries) {
    if (configuredKeys.has(entry.key)) {
      continue;
    }
    rows.push({ ...entry, group: "Thông số chung" });
  }

  return rows;
};

export const groupSpecRows = (rows: ResolvedSpecRow[]): SpecGroup[] => {
  const groups: SpecGroup[] = [];
  const index = new Map<string, number>();

  for (const row of rows) {
    const existing = index.get(row.group);
    if (existing === undefined) {
      index.set(row.group, groups.length);
      groups.push({ group: row.group, rows: [row] });
    } else {
      groups[existing].rows.push(row);
    }
  }

  return groups;
};
