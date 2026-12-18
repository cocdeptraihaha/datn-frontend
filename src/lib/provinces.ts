// Source: https://provinces.open-api.vn/api/v2 (province -> ward, no district).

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

export const parseStoredAddress = async (
  stored: StoredAddress | null | undefined,
): Promise<AddressValue> => {
  const empty = emptyAddress();
  if (!stored) return empty;

  const streetPart = (stored.street ?? stored.address ?? "").trim();
  const hasParts = Boolean(stored.ward?.trim() || stored.city?.trim());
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
