"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import AddressFields from "@/components/address/AddressFields";
import type { TenantCustomer } from "@/components/storefront/CustomerAuthProvider";
import customerApi from "@/lib/customerApi";
import { parseStoredAddress, type AddressValue } from "@/lib/provinces";
import {
  CUSTOMER_ADDRESS_BOOK_FIELD_MAP,
  customerAddressBookFormSchema,
  mapLaravelErrors,
  readApiError,
  type CustomerAddressBookFormValues,
} from "@/lib/auth-storefront-schema";
import {
  addressToValue,
  buildAddressesPutPayload,
  buildAddressFromInput,
  customerAddressesQueryKey,
  normalizeAddressList,
  parseCustomerAddressesResponse,
  parseLegacyAddress,
  type SavedCustomerAddress,
} from "@/lib/customer-addresses";
import { accountInputClass } from "./account-styles";

const emptyAddressValue = (): AddressValue => ({
  street: "",
  provinceCode: null,
  provinceName: "",
  wardCode: null,
  wardName: "",
});
type AddressFormMode = { type: "add" } | { type: "edit"; id: string } | null;

const formValuesFromAddress = (
  address: SavedCustomerAddress,
): CustomerAddressBookFormValues => ({
  name: address.name,
  phone: address.phone,
  address: addressToValue(address),
  is_default: address.is_default,
});

const legacyAddressList = (customer: TenantCustomer): SavedCustomerAddress[] => {
  const parsed = parseLegacyAddress(customer.default_address, {
    name: customer.name,
    phone: customer.phone ?? "",
  });
  return parsed ? [parsed] : [];
};

interface AccountAddressPanelProps {
  active: boolean;
  customer: TenantCustomer;
  onRefresh: () => Promise<void>;
  setMessage: (message: string) => void;
  setError: (error: string) => void;
}
export default function AccountAddressPanel({
  active,
  customer,
  onRefresh,
  setMessage,
  setError,
}: AccountAddressPanelProps) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [formMode, setFormMode] = useState<AddressFormMode>(null);
  const queryKey = useMemo(() => customerAddressesQueryKey(customer.id), [customer.id]);
  const initialAddresses = useMemo(() => legacyAddressList(customer), [customer]);

  const addressesQuery = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await customerApi.get("/customer/addresses");
      if (!res || res.data === undefined) return legacyAddressList(customer);
      return parseCustomerAddressesResponse(res.data, {
        name: customer.name,
        phone: customer.phone ?? "",
      });
    },
    enabled: active,
    retry: false,
  });

  const addresses = addressesQuery.data ?? initialAddresses;

  const addressForm = useForm<CustomerAddressBookFormValues>({
    resolver: zodResolver(customerAddressBookFormSchema),
    defaultValues: {
      name: "",
      phone: "",
      address: emptyAddressValue(),
      is_default: false,
    },
    mode: "onTouched",
  });

  const errors = addressForm.formState.errors;
  const { getValues, setValue } = addressForm;
  const addressTouched = useRef(false);
  const editRevision = useRef(0);
  // Key parsed results by the persisted address text, never by input state.
  // A pending promise is shared across rerenders/StrictMode effect replays.
  const parseCache = useMemo(
    () => ({ customerId: customer.id, entries: new Map<string, Promise<AddressValue | null>>() }),
    [customer.id],
  );
  const storedTarget =
    formMode?.type === "edit"
      ? addresses.find((item) => item.id === formMode.id)
      : null;
  const storedText = storedTarget
    ? [storedTarget.street, storedTarget.ward, storedTarget.city]
        .map((part) => part.trim())
        .filter(Boolean)
        .join(", ")
    : "";
  const storedProvinceCode = storedTarget?.province_code ?? null;
  const storedWardCode = storedTarget?.ward_code ?? null;
  const storedWardName = storedTarget?.ward ?? "";
  const needsParse = Boolean(
    storedTarget && (!storedTarget.province_code || !storedTarget.ward_code),
  );

  useEffect(() => {
    if (!formMode || formMode.type !== "edit" || !needsParse || !storedText) return;
    if (addressTouched.current) return;
    const revision = editRevision.current;
    let cancelled = false;
    let pending = parseCache.entries.get(storedText);
    if (!pending) {
      pending = parseStoredAddress({ address: storedText }).catch(() => null);
      parseCache.entries.set(storedText, pending);
    }

    void pending.then((parsed) => {
      if (cancelled || revision !== editRevision.current || addressTouched.current) return;
      // A failed/unmatched parse must leave the raw address available to edit.
      if (!parsed?.provinceCode) return;
      const current = getValues("address");
      // Do not replace existing structured codes with a conflicting guess.
      if (storedProvinceCode && storedProvinceCode !== parsed.provinceCode) return;
      if (storedWardCode && parsed.wardCode && storedWardCode !== parsed.wardCode) return;
      const next = {
        street: parsed.street || current.street,
        provinceCode: storedProvinceCode ?? parsed.provinceCode,
        provinceName: parsed.provinceName || current.provinceName,
        wardCode: storedWardCode ?? parsed.wardCode,
        wardName: storedWardCode ? storedWardName : parsed.wardName,
      };
      if (
        next.street !== current.street ||
        next.provinceCode !== current.provinceCode ||
        next.provinceName !== current.provinceName ||
        next.wardCode !== current.wardCode ||
        next.wardName !== current.wardName
      ) {
        setValue("address", next);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    formMode,
    needsParse,
    storedText,
    storedProvinceCode,
    storedWardCode,
    storedWardName,
    parseCache,
    getValues,
    setValue,
  ]);

  const closeForm = () => setFormMode(null);

  const persistAddresses = async (
    next: SavedCustomerAddress[],
    successMessage: string,
  ) => {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const normalized = normalizeAddressList(next);
      const res = await customerApi.put(
        "/customer/addresses",
        buildAddressesPutPayload(normalized),
      );
      const meta = (res?.data as { meta?: { addresses?: unknown } } | undefined)?.meta;
      const finalList = Array.isArray(meta?.addresses)
        ? parseCustomerAddressesResponse(res?.data)
        : normalized;
      queryClient.setQueryData(queryKey, finalList);
      void queryClient.invalidateQueries({ queryKey, refetchType: "none" });
      closeForm();
      setMessage(successMessage);
      await onRefresh();
    } catch (err: unknown) {
      console.error("customer address update failed", readApiError(err).status ?? "network");
      const mapped = mapLaravelErrors(
        readApiError(err).errors,
        CUSTOMER_ADDRESS_BOOK_FIELD_MAP,
      );
      mapped.fields.forEach((field) => {
        addressForm.setError(field.path as keyof CustomerAddressBookFormValues, {
          type: "server",
          message: field.message,
        });
      });
      setError(mapped.unmapped[0] || "Không thể lưu địa chỉ");
    } finally {
      setSaving(false);
    }
  };
  const openAdd = () => {
    editRevision.current++;
    addressTouched.current = false;
    setError("");
    setMessage("");
    setFormMode({ type: "add" });
    addressForm.reset({
      name: customer.name ?? "",
      phone: customer.phone ?? "",
      address: emptyAddressValue(),
      is_default: addresses.length === 0,
    });
  };

  const openEdit = (item: SavedCustomerAddress) => {
    editRevision.current++;
    addressTouched.current = false;
    setError("");
    setMessage("");
    setFormMode({ type: "edit", id: item.id });
    addressForm.reset(formValuesFromAddress(item));
  };

  const handleAddressSave = addressForm.handleSubmit(async (values) => {
    const editingId = formMode?.type === "edit" ? formMode.id : null;
    const entry = buildAddressFromInput({
      id: editingId ?? undefined,
      name: values.name,
      phone: values.phone,
      street: values.address.street,
      city: values.address.provinceName,
      ward: values.address.wardName,
      province_code: values.address.provinceCode,
      ward_code: values.address.wardCode,
      is_default: values.is_default,
    });
    let list = editingId
      ? addresses.map((item) => (item.id === editingId ? entry : item))
      : [...addresses, entry];
    if (entry.is_default) {
      list = list.map((item) => ({ ...item, is_default: item.id === entry.id }));
    } else if (editingId) {
      const wasDefault = addresses.find((item) => item.id === editingId)?.is_default;
      const other = list.find((item) => item.id !== editingId);
      if (wasDefault && other) {
        list = list.map((item) => ({ ...item, is_default: item.id === other.id }));
      }
    }
    await persistAddresses(list, editingId ? "Đã cập nhật địa chỉ" : "Đã thêm địa chỉ");
  });

  const handleSetDefault = (id: string) => {
    void persistAddresses(
      addresses.map((item) => ({ ...item, is_default: item.id === id })),
      "Đã đặt địa chỉ mặc định",
    );
  };

  const handleDelete = (id: string) => {
    if (formMode?.type === "edit" && formMode.id === id) closeForm();
    void persistAddresses(
      addresses.filter((item) => item.id !== id),
      "Đã xóa địa chỉ",
    );
  };
  if (!active) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="bg-tenant-surface rounded-lg border border-tenant-foreground/10 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-tenant-foreground">Sổ địa chỉ giao hàng</h2>
          <button
            type="button"
            onClick={openAdd}
            className="rounded-md border border-tenant-foreground/10 px-3 py-1.5 text-sm font-medium text-tenant-foreground hover:bg-tenant-background"
          >
            Thêm địa chỉ mới
          </button>
        </div>
        {addresses.length === 0 ? (
          <p className="text-sm text-tenant-foreground/70">Chưa có địa chỉ giao hàng.</p>
        ) : (
          <ul className="space-y-3" data-testid="address-list">            {addresses.map((item) => (
              <li key={item.id} className="rounded-md border border-tenant-foreground/10 p-3 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-sm text-tenant-foreground">{item.name}</span>
                  <span className="text-sm text-tenant-foreground/70">{item.phone}</span>
                  {item.is_default ? (
                    <span className="rounded bg-tenant-primary/10 px-2 py-0.5 text-xs font-semibold text-tenant-primary">
                      Mặc định
                    </span>
                  ) : null}
                </div>
                <p className="text-sm text-tenant-foreground/80">
                  {[item.street, item.ward, item.city].filter(Boolean).join(", ")}
                </p>                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="text-xs font-medium text-tenant-foreground underline underline-offset-2"
                  >
                    Sửa
                  </button>
                  {!item.is_default ? (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(item.id)}
                      disabled={saving}
                      className="text-xs font-medium text-tenant-foreground underline underline-offset-2 disabled:opacity-50"
                    >
                      Đặt mặc định
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    disabled={saving}
                    className="text-xs font-medium text-rose-600 underline underline-offset-2 disabled:opacity-50"
                  >
                    Xóa
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>      {formMode ? (
        <form
          onSubmit={handleAddressSave}
          noValidate
          className="bg-tenant-surface rounded-lg border border-tenant-foreground/10 p-6 space-y-4"
        >
          <h2 className="font-semibold text-tenant-foreground">
            {formMode.type === "edit" ? "Sửa địa chỉ" : "Thêm địa chỉ"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="account-address-name"
                className="block text-sm font-medium text-tenant-foreground mb-1"
              >
                Tên người nhận
              </label>
              <input
                id="account-address-name"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "account-address-name-error" : undefined}
                className={accountInputClass}
                {...addressForm.register("name")}
              />
              {errors.name ? (
                <p id="account-address-name-error" role="alert" className="mt-1 text-xs text-rose-600">
                  {errors.name.message}
                </p>
              ) : null}
            </div>            <div>
              <label
                htmlFor="account-address-phone"
                className="block text-sm font-medium text-tenant-foreground mb-1"
              >
                Số điện thoại
              </label>
              <input
                id="account-address-phone"
                type="tel"
                aria-invalid={errors.phone ? true : undefined}
                aria-describedby={errors.phone ? "account-address-phone-error" : undefined}
                className={accountInputClass}
                {...addressForm.register("phone")}
              />
              {errors.phone ? (
                <p id="account-address-phone-error" role="alert" className="mt-1 text-xs text-rose-600">
                  {errors.phone.message}
                </p>
              ) : null}
            </div>
          </div>
          <Controller
            control={addressForm.control}
            name="address"
            render={({ field }) => (
              <AddressFields
                value={field.value}
                onChange={(next) => {
                  addressTouched.current = true;
                  field.onChange(next);
                }}
                required
                storefront
                idPrefix="account-address"
                inputClassName={accountInputClass}
                labelClassName="block text-sm font-medium text-tenant-foreground mb-1"
                streetPlaceholder="Đường / số nhà"
                errors={{
                  street: errors.address?.street?.message,
                  province: errors.address?.provinceCode?.message,
                  ward: errors.address?.wardCode?.message,
                }}
              />
            )}
          />          <label className="flex items-center gap-2 text-sm text-tenant-foreground">
            <input
              type="checkbox"
              className="accent-tenant-primary"
              {...addressForm.register("is_default")}
            />
            Đặt làm địa chỉ mặc định
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "Lưu địa chỉ"}
            </button>
            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              className="rounded-md border border-tenant-foreground/10 px-4 py-2 text-sm font-medium text-tenant-foreground hover:bg-tenant-background disabled:opacity-50"
            >
              Hủy
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}