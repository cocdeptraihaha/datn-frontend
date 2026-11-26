// Vietnam administrative units, new 2-level model after the 07/2025 merger.
// Source: https://provinces.open-api.vn/api/v2 (province -> ward, no district).
// Disclaimer: the dataset is current as of July 2025; later administrative
// changes are only reflected once the upstream API is updated.

export const PROVINCES_API_BASE =
  process.env.NEXT_PUBLIC_PROVINCES_API_BASE ?? "https://provinces.open-api.vn/api/v2";

export interface Province {
  name: string;
  code: number;
  division_type: string;
  codename?: string;
}

export interface Ward {
  name: string;
  code: number;
  division_type: string;
  codename?: string;
  province_code: number;
}

/** Address shape saved on orders/customers; keeps legacy keys for old rows. */
export interface StoredAddress {
  address?: string;
  street?: string;
  ward?: string;
  district?: string;
  city?: string;
  province_name?: string;
  ward_name?: string;
  province_code?: number;
  ward_code?: number;
}

export interface AddressSelection {
  provinceCode: number | null;
  wardCode: number | null;
}

export interface ParsedAddress extends AddressSelection {
  provinceName: string;
  wardName: string;
}

export interface AddressValue extends ParsedAddress {
  street: string;
}

export const emptyAddress = (): AddressValue => ({
  street: "",
  provinceCode: null,
  provinceName: "",
  wardCode: null,
  wardName: "",
});

const ADMIN_PREFIXES = [
  "thanh pho",
  "thi xa",
  "thi tran",
  "tinh",
  "quan",
  "huyen",
  "phuong",
  "xa",
  "tp",
];

/** Lowercase, strip diacritics and administrative prefixes for fuzzy matching. */
export const normalizeAdminName = (name: string): string => {
  const plain = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\./g, " ")
    .trim()
    .replace(/\s+/g, " ");

  for (const prefix of ADMIN_PREFIXES) {
    if (plain === prefix) return "";
    if (plain.startsWith(`${prefix} `)) {
      return plain.slice(prefix.length + 1).trim();
    }
  }
  return plain;
};

export const buildAddressLabel = (
  street: string,
  wardName?: string | null,
  provinceName?: string | null,
): string => [street.trim(), wardName, provinceName].filter(Boolean).join(", ");

const splitSegments = (value?: string): string[] =>
  (value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

const sameName = (a: string, b: string): boolean => a.trim() === b.trim();

const apiFetch = async <T,>(path: string): Promise<T> => {
  const response = await fetch(`${PROVINCES_API_BASE}${path}`, {
    headers: { Accept: "application/json" },
    // Fail fast so the dropdowns can show the retry state instead of hanging.
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Provinces API ${response.status}`);
  }
  return (await response.json()) as T;
};

export const fetchProvinces = (): Promise<Province[]> => apiFetch<Province[]>("/?depth=1");

export const fetchWards = async (provinceCode: number): Promise<Ward[]> => {
  const data = await apiFetch<{ wards?: Ward[] }>(`/p/${provinceCode}?depth=2`);
  return data.wards ?? [];
};

/**
 * Parse a stored address right-to-left against the live API v2 data:
 *   [street..., ward, province]
 * The last segment must equal a province name exactly, the one before it a
 * ward name exactly (data comes from the same API, so no formatting fixes).
 * Whatever remains is the low-level street address. If the province cannot be
 * resolved, the whole string is kept as the street address.
 */
export const parseStoredAddress = async (
  stored: StoredAddress | null | undefined,
): Promise<AddressValue> => {
  const empty = emptyAddress();
  if (!stored) return empty;

  const streetPart = (stored.street ?? stored.address ?? "").trim();
  const hasParts = Boolean(stored.ward?.trim() || stored.city?.trim());
  // Prefer the split fields when present; otherwise the string may already be
  // a full "street, ward, province" label.
  const fullAddress = hasParts
    ? [streetPart, stored.ward?.trim(), stored.city?.trim()].filter(Boolean).join(", ")
    : (stored.address ?? stored.street ?? "").trim();

  if (!fullAddress) return empty;

  const segments = splitSegments(fullAddress);
  if (segments.length < 2) return { ...empty, street: fullAddress };

  const provinces = await fetchProvinces().catch(() => []);
  const provinceName = segments[segments.length - 1];
  const province = provinces.find((item) => sameName(item.name, provinceName));
  if (!province) {
    return { ...empty, street: fullAddress };
  }

  const rest = segments.slice(0, -1);
  const wards = await fetchWards(province.code).catch(() => []);
  const wardName = rest[rest.length - 1];
  const ward = wardName ? wards.find((item) => sameName(item.name, wardName)) : undefined;

  if (!ward) {
    // Province is known; everything above it stays as the street address.
    return {
      street: rest.join(", "),
      provinceCode: province.code,
      provinceName: province.name,
      wardCode: null,
      wardName: "",
    };
  }

  return {
    street: rest.slice(0, -1).join(", "),
    provinceCode: province.code,
    provinceName: province.name,
    wardCode: ward.code,
    wardName: ward.name,
  };
};
