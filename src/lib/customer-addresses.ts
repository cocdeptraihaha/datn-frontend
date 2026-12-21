import { unwrapData, unwrapMeta } from "./apiEnvelope";
import type { AddressValue, StoredAddress } from "./provinces";

export const customerAddressesQueryKey = (
  customerId: number | string | null | undefined,
) => ["customer", "addresses", customerId ?? "guest"] as const;

export type SavedCustomerAddress = {
  id: string;
  name: string;
  phone: string;
  street: string;
  city: string;
  ward: string;
  province_code: number | null;
  ward_code: number | null;
  is_default: boolean;
};

type RawAddress = Partial<Omit<SavedCustomerAddress, "province_code" | "ward_code">> & {
  address?: string;
  district?: string;
  province_name?: string;
  ward_name?: string;
  province_code?: number | string | null;
  ward_code?: number | string | null;
};

const asText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const asNumberOrNull = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};
export const createAddressId = (): string => {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
};

const normalizeRawAddress = (
  raw: RawAddress,
  fallback: { name?: string; phone?: string } = {},
): Omit<SavedCustomerAddress, "id" | "is_default"> => ({
  name: asText(raw.name) || asText(fallback.name),
  phone: asText(raw.phone) || asText(fallback.phone),
  street: asText(raw.street) || asText(raw.address),
  city: asText(raw.city) || asText(raw.province_name),
  ward: asText(raw.ward) || asText(raw.ward_name),
  province_code: asNumberOrNull(raw.province_code),
  ward_code: asNumberOrNull(raw.ward_code),
});

const hasAddressContent = (raw: RawAddress): boolean => {
  const normalized = normalizeRawAddress(raw);
  return Boolean(normalized.street || normalized.city || normalized.ward);
};
export const normalizeAddressList = (
  list: SavedCustomerAddress[],
): SavedCustomerAddress[] => {
  if (list.length === 0) return [];
  const explicitDefault = list.findIndex((item) => item.is_default);
  const defaultIndex = explicitDefault >= 0 ? explicitDefault : 0;
  return list.map((item, index) => ({
    ...item,
    is_default: index === defaultIndex,
  }));
};

export const parseLegacyAddress = (
  legacy: unknown,
  fallback: { name?: string; phone?: string } = {},
): SavedCustomerAddress | null => {
  if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) return null;
  const raw = legacy as RawAddress;
  if (!hasAddressContent(raw)) return null;
  return {
    id: createAddressId(),
    ...normalizeRawAddress(raw, fallback),
    is_default: true,
  };
};
export const parseCustomerAddressesResponse = (
  payload: unknown,
  fallback: { name?: string; phone?: string } = {},
): SavedCustomerAddress[] => {
  const metaAddresses = unwrapMeta(payload).addresses;
  if (Array.isArray(metaAddresses)) {
    const parsed = metaAddresses
      .filter(
        (item): item is RawAddress =>
          Boolean(item) && typeof item === "object" && !Array.isArray(item),
      )
      .filter((item) => hasAddressContent(item))
      .map((item) => {
        const raw = item as RawAddress & { id?: string; is_default?: boolean };
        return {
          id: asText(raw.id) || createAddressId(),
          ...normalizeRawAddress(raw, fallback),
          is_default: Boolean(raw.is_default),
        };
      });
    return normalizeAddressList(parsed);
  }

  const legacy = unwrapData<unknown>(payload);
  const converted = parseLegacyAddress(legacy, fallback);
  return converted ? [converted] : [];
};
export const addressToValue = (address: SavedCustomerAddress): AddressValue => ({
  street: address.street,
  provinceCode: address.province_code,
  provinceName: address.city,
  wardCode: address.ward_code,
  wardName: address.ward,
});

export const addressToStored = (address: SavedCustomerAddress): StoredAddress => ({
  street: address.street,
  address: address.street,
  city: address.city,
  ward: address.ward,
  province_code: address.province_code ?? undefined,
  ward_code: address.ward_code ?? undefined,
});

export const toLegacyAddress = (address: SavedCustomerAddress) => ({
  street: address.street,
  city: address.city,
  ward: address.ward,
  province_code: address.province_code,
  ward_code: address.ward_code,
});

export const toApiAddress = (address: SavedCustomerAddress) => ({
  id: address.id,
  name: address.name,
  phone: address.phone,
  street: address.street,
  city: address.city,
  ward: address.ward,
  province_code: address.province_code,
  ward_code: address.ward_code,
  is_default: address.is_default,
});
export const buildAddressesPutPayload = (list: SavedCustomerAddress[]) => {
  const normalized = normalizeAddressList(list);
  const defaultAddress = normalized.find((item) => item.is_default);
  return {
    ...(defaultAddress ? { address: toLegacyAddress(defaultAddress) } : {}),
    addresses: normalized.map(toApiAddress),
  };
};

export const buildAddressFromInput = (input: {
  id?: string;
  name: string;
  phone: string;
  street: string;
  city: string;
  ward: string;
  province_code: number | null;
  ward_code: number | null;
  is_default?: boolean;
}): SavedCustomerAddress => ({
  id: input.id ?? createAddressId(),
  name: input.name.trim(),
  phone: input.phone.trim(),
  street: input.street.trim(),
  city: input.city.trim(),
  ward: input.ward.trim(),
  province_code: input.province_code,
  ward_code: input.ward_code,
  is_default: Boolean(input.is_default),
});
const sameAddressField = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

export const appendCheckoutAddress = (
  existing: SavedCustomerAddress[],
  input: {
    name: string;
    phone: string;
    street: string;
    city: string;
    ward: string;
    province_code: number | null;
    ward_code: number | null;
  },
): SavedCustomerAddress[] => {
  const candidate = buildAddressFromInput(input);
  const duplicate = existing.some(
    (item) =>
      sameAddressField(item.name, candidate.name) &&
      sameAddressField(item.phone, candidate.phone) &&
      sameAddressField(item.street, candidate.street) &&
      sameAddressField(item.city, candidate.city) &&
      sameAddressField(item.ward, candidate.ward) &&
      item.province_code === candidate.province_code &&
      item.ward_code === candidate.ward_code,
  );
  if (duplicate) return existing;
  return normalizeAddressList([
    ...existing,
    { ...candidate, is_default: existing.length === 0 },
  ]);
};