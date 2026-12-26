export type VariantAttributeValue = {
  id?: number;
  value?: string | null;
  label?: string | null;
  color_code?: string | null;
  attribute?: { id?: number; name?: string | null; code?: string | null } | null;
};

export type VariantOptionSource = {
  id: number;
  sku?: string | null;
  available?: number | null;
  stock_quantity?: number | null;
  is_active?: boolean | number;
  options_summary?: unknown;
  attribute_values?: VariantAttributeValue[] | null;
};

export type VariantOptionEntry<T extends VariantOptionSource> = {
  variant: T;
  options: Record<string, string>;
};

export type VariantOptionModel<T extends VariantOptionSource> = {
  entries: VariantOptionEntry<T>[];
  attributeGroups: Record<string, string[]>;
  optionColors: Record<string, Record<string, string>>;
  fallbackGroup: string | null;
  standard: boolean;
};

const FALLBACK_GROUP_CANDIDATES = ["SKU", "Phiên bản", "Phân loại"] as const;
const COLOR_CODE_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

const hasOwn = (record: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(record, key);

const optionEquals = (
  options: Record<string, string>,
  key: string,
  value: string,
): boolean => hasOwn(options, key) && options[key] === value;

const textValue = (value: unknown): string => {
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return "";
};

export const validColorCode = (value: unknown): string | null => {
  const code = textValue(value);
  return code && COLOR_CODE_PATTERN.test(code) ? code : null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

type NormalizedVariant = {
  baseOptions: Record<string, string>;
  colorCodes: Map<string, Map<string, string>>;
};

const normalizeVariant = (variant: VariantOptionSource): NormalizedVariant => {
  const derived = new Map<string, string>();
  const colorCodes = new Map<string, Map<string, string>>();
  const aliases = new Set<string>();

  const addAlias = (value: unknown) => {
    const alias = textValue(value);
    if (alias) {
      aliases.add(alias);
      aliases.add(alias.toLowerCase());
    }
  };

  for (const entry of variant.attribute_values ?? []) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const name = textValue(entry.attribute?.name);
    const code = textValue(entry.attribute?.code);
    addAlias(name);
    addAlias(code);

    const key = name || code;
    const rawValue = textValue(entry.value);
    const label = textValue(entry.label);
    const value = label || rawValue;
    if (!key || !value) {
      continue;
    }
    derived.set(key, value);

    const color = validColorCode(entry.color_code);
    if (color) {
      const byValue = colorCodes.get(key) ?? new Map<string, string>();
      byValue.set(value, color);
      if (rawValue && rawValue !== value) {
        byValue.set(rawValue, color);
      }
      colorCodes.set(key, byValue);
    }
  }

  const baseOptions = new Map<string, string>();
  if (isRecord(variant.options_summary)) {
    for (const [rawKey, rawValue] of Object.entries(variant.options_summary)) {
      const key = rawKey.trim();
      const value = textValue(rawValue);
      if (!key || !value) {
        continue;
      }
      if (aliases.has(key) || aliases.has(key.toLowerCase())) {
        continue;
      }
      baseOptions.set(key, value);
    }
  }
  for (const [key, value] of derived) {
    if (!baseOptions.has(key)) {
      baseOptions.set(key, value);
    }
  }

  return { baseOptions: Object.fromEntries(baseOptions), colorCodes };
};

const pickFallbackGroup = (usedKeys: Set<string>): string => {
  for (const candidate of FALLBACK_GROUP_CANDIDATES) {
    if (!usedKeys.has(candidate)) {
      return candidate;
    }
  }
  let suffix = 2;
  while (usedKeys.has(`Lựa chọn ${suffix}`)) {
    suffix += 1;
  }
  return `Lựa chọn ${suffix}`;
};

export function buildVariantOptionModel<T extends VariantOptionSource>(
  variants: readonly T[] = [],
): VariantOptionModel<T> {
  const normalized = variants.filter(isActiveVariant).map((variant) => ({
    variant,
    ...normalizeVariant(variant),
  }));

  const usedKeys = new Set<string>();
  normalized.forEach(({ baseOptions }) => {
    Object.keys(baseOptions).forEach((key) => usedKeys.add(key));
  });

  const keySignatures = normalized.map(({ baseOptions }) =>
    Object.keys(baseOptions).sort().join("\u0000"),
  );
  const combinationSignatures = normalized.map(({ baseOptions }) =>
    Object.entries(baseOptions)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, value]) => `${key}\u0001${value}`)
      .join("\u0000"),
  );

  const standard =
    normalized.length <= 1 ||
    (usedKeys.size > 0 &&
      keySignatures.every((signature) => signature === keySignatures[0]) &&
      new Set(combinationSignatures).size === normalized.length);

  const entries: VariantOptionEntry<T>[] = normalized.map(({ variant, baseOptions }) => ({
    variant,
    options: { ...baseOptions },
  }));

  let fallbackGroup: string | null = null;
  if (!standard && entries.length > 1) {
    fallbackGroup = pickFallbackGroup(usedKeys);

    const candidateLabels = entries.map(
      ({ variant }) => textValue(variant.sku) || `#${variant.id}`,
    );
    const labelCounts = new Map<string, number>();
    candidateLabels.forEach((label) => {
      labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
    });

    entries.forEach((entry, index) => {
      const label = candidateLabels[index];
      const uniqueLabel =
        (labelCounts.get(label) ?? 0) > 1 ? `${label} (${entry.variant.id})` : label;
      entry.options = { ...entry.options, [fallbackGroup as string]: uniqueLabel };
    });
  }

  const attributeGroupsMap = new Map<string, string[]>();
  for (const entry of entries) {
    for (const [key, value] of Object.entries(entry.options)) {
      const values = attributeGroupsMap.get(key) ?? [];
      if (!values.includes(value)) {
        values.push(value);
      }
      attributeGroupsMap.set(key, values);
    }
  }

  const optionColorsMap = new Map<string, Map<string, string>>();
  for (const { colorCodes } of normalized) {
    for (const [key, codes] of colorCodes) {
      const values = attributeGroupsMap.get(key);
      if (!values) {
        continue;
      }
      const mapped = optionColorsMap.get(key) ?? new Map<string, string>();
      for (const [value, code] of codes) {
        if (values.includes(value)) {
          mapped.set(value, code);
        }
      }
      optionColorsMap.set(key, mapped);
    }
  }

  const attributeGroups = Object.fromEntries(attributeGroupsMap);
  const optionColors = Object.fromEntries(
    [...optionColorsMap].map(([key, codes]) => [key, Object.fromEntries(codes)]),
  );

  return { entries, attributeGroups, optionColors, fallbackGroup, standard };
}

export type VariantOptionStockState =
  | "in_stock"
  | "sold_out"
  | "sold_out_combination"
  | "alternate"
  | "unavailable";

export function isActiveVariant(variant: { is_active?: boolean | number }): boolean {
  return variant.is_active !== false && variant.is_active !== 0;
}

const optionCandidates = <T extends VariantOptionSource>(
  model: VariantOptionModel<T>,
  key: string,
  value: string,
): VariantOptionEntry<T>[] =>
  model.entries.filter((entry) => optionEquals(entry.options, key, value));

const optionMatches = <T extends VariantOptionSource>(
  candidates: VariantOptionEntry<T>[],
  options: Record<string, string>,
): VariantOptionEntry<T>[] =>
  candidates.filter((entry) =>
    Object.entries(options).every(([key, value]) => optionEquals(entry.options, key, value)),
  );

export function variantOptionStockState<T extends VariantOptionSource>(
  model: VariantOptionModel<T>,
  selectedOptions: Record<string, string>,
  key: string,
  value: string,
): VariantOptionStockState {
  const candidates = optionCandidates(model, key, value);
  if (!candidates.length) return "unavailable";
  if (!candidates.some(({ variant }) => variantStockQuantity(variant) > 0)) return "sold_out";

  const compatible = optionMatches(candidates, { ...selectedOptions, [key]: value });
  if (compatible.some(({ variant }) => variantStockQuantity(variant) > 0)) return "in_stock";
  if (compatible.length) return "sold_out_combination";
  return "alternate";
}

export function isVariantOptionAvailable<T extends VariantOptionSource>(
  model: VariantOptionModel<T>,
  selectedOptions: Record<string, string>,
  key: string,
  value: string,
): boolean {
  // A value that leads to a stocked variant stays reachable even if the
  // current combination is sold out or does not exist. If the entire product
  // is sold out, retain browsing of the remaining active variant information.
  const state = variantOptionStockState(model, selectedOptions, key, value);
  const anyStock = model.entries.some(({ variant }) => variantStockQuantity(variant) > 0);
  return state !== "unavailable" && (state !== "sold_out" || !anyStock);
}

export function selectVariantOption<T extends VariantOptionSource>(
  model: VariantOptionModel<T>,
  selectedOptions: Record<string, string>,
  key: string,
  value: string,
): Record<string, string> | null {
  const candidates = optionCandidates(model, key, value);
  if (!isVariantOptionAvailable(model, selectedOptions, key, value)) return null;

  const nextOptions = { ...selectedOptions, [key]: value };
  const compatible = optionMatches(candidates, nextOptions);
  const anyStock = model.entries.some(({ variant }) => variantStockQuantity(variant) > 0);
  // Preserve explicit partial choices after clearing when at least one stocked
  // combination remains reachable. A fully sold-out product is view-only.
  if (model.standard && compatible.some(({ variant }) => !anyStock || variantStockQuantity(variant) > 0)) {
    return nextOptions;
  }

  // The current combination cannot be formed. Keep the clicked value and
  // move to a real variant, preferring available stock then the fewest changes.
  let best = candidates[0];
  let bestInStock = -1;
  let bestScore = -1;
  for (const candidate of candidates) {
    const inStock = variantStockQuantity(candidate.variant) > 0 ? 1 : 0;
    const score = Object.entries(candidate.options).reduce(
      (sum, [optionKey, optionValue]) =>
        sum + (optionKey !== key && optionEquals(selectedOptions, optionKey, optionValue) ? 1 : 0),
      0,
    );
    if (inStock > bestInStock || (inStock === bestInStock && score > bestScore)) {
      best = candidate;
      bestInStock = inStock;
      bestScore = score;
    }
  }

  return { ...best.options };
}

export function resolveVariantSelection<T extends VariantOptionSource>(
  model: VariantOptionModel<T>,
  explicitOptions: Record<string, string> | null,
): { selectedVariant: T | null; selectedOptions: Record<string, string> } {
  const defaultEntry = model.entries.find(({ variant }) => variantStockQuantity(variant) > 0) ?? model.entries[0] ?? null;
  if (explicitOptions === null) {
    return {
      selectedVariant: defaultEntry?.variant ?? null,
      selectedOptions: defaultEntry?.options ?? {},
    };
  }

  const explicitEntries = Object.entries(explicitOptions);
  if (explicitEntries.length === 0) {
    return { selectedVariant: null, selectedOptions: {} };
  }

  const match = model.entries.find((entry) => {
    const entryOptions = Object.entries(entry.options);
    return (
      entryOptions.length === explicitEntries.length &&
      explicitEntries.every(([key, value]) => optionEquals(entry.options, key, value))
    );
  });

  return { selectedVariant: match?.variant ?? null, selectedOptions: explicitOptions };
}

export function variantStockQuantity(variant: {
  stock_quantity?: number | null;
  available?: number | null;
  is_active?: boolean | number;
}): number {
  if (!isActiveVariant(variant)) return 0;
  const raw = variant.available ?? variant.stock_quantity ?? 0;
  const amount = Number(raw);
  return Number.isFinite(amount) ? Math.max(0, amount) : 0;
}

export const variantOptionStockLabel = (state: VariantOptionStockState): string | null => {
  switch (state) {
    case "sold_out":
      return "Hết hàng";
    case "sold_out_combination":
      return "Hết hàng tổ hợp này · có phiên bản khác";
    case "alternate":
      return "Có phiên bản khác";
    case "unavailable":
      return "Không có phiên bản";
    default:
      return null;
  }
};

export const optionColorCode = (
  optionColors: Record<string, Record<string, string>> | null | undefined,
  key: string,
  value: string,
): string | null => {
  if (!optionColors || !hasOwn(optionColors, key)) {
    return null;
  }
  const colors = optionColors[key];
  if (!colors || !hasOwn(colors, value)) {
    return null;
  }
  return colors[value] ?? null;
};
