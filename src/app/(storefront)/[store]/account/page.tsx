"use client";

import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LogIn, LogOut, MapPin, Package, User } from "lucide-react";
import {
  CustomerAccount,
  TenantCustomer,
  useCustomerAuth,
} from "@/components/storefront/CustomerAuthProvider";
import { useCustomerLogin } from "@/components/storefront/CustomerLoginProvider";
import AddressFields from "@/components/address/AddressFields";
import customerApi from "@/lib/customerApi";
import { useCustomerOrdersQuery } from "@/lib/queries";
import { parseStoredAddress, type AddressValue, type StoredAddress } from "@/lib/provinces";
import {
  CUSTOMER_ADDRESS_FIELD_MAP,
  CUSTOMER_PROFILE_FIELD_MAP,
  customerAddressFormSchema,
  customerProfileSchema,
  mapLaravelErrors,
  readApiError,
  type CustomerAddressFormValues,
  type CustomerProfileFormValues,
} from "@/lib/auth-storefront-schema";

interface OrderItem {
  id: number;
}

interface CustomerOrder {
  id: number;
  order_number: string;
  status: string;
  grand_total: number | string;
  created_at: string;
  items?: OrderItem[];
}

const formatMoney = (value: number | string) =>
  Number(value).toLocaleString("vi-VN", { style: "currency", currency: "VND" });

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-tenant-primary";

type Tab = "orders" | "profile" | "address";

const addressFromStored = (stored: StoredAddress | null): AddressValue => ({
  street: stored?.street ?? stored?.address ?? "",
  provinceCode: stored?.province_code ?? null,
  provinceName: stored?.city ?? "",
  wardCode: stored?.ward_code ?? null,
  wardName: stored?.ward ?? "",
});

export default function AccountPage() {
  const { account, customer, loading, logout, refresh } = useCustomerAuth();
  const { openLogin } = useCustomerLogin();

  if (loading) {
    return (
      <div className="container mx-auto py-16 px-4 max-w-6xl flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-tenant-primary" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="container mx-auto py-16 px-4 max-w-md min-h-[60vh]">
        <div className="rounded-2xl border border-gray-200 bg-tenant-surface p-8 text-center shadow-sm">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-tenant-primary/10 text-tenant-primary">
            <LogIn className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-bold text-tenant-foreground">Đăng nhập để xem tài khoản</h1>
          <p className="mt-2 text-sm text-gray-500">
            Theo dõi đơn hàng, lưu địa chỉ giao hàng và quản lý hồ sơ của bạn.
          </p>
          <button
            type="button"
            onClick={openLogin}
            className="mt-6 w-full rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Đăng nhập
          </button>
        </div>
      </div>
    );
  }

  return (
    <AccountContent
      account={account}
      customer={customer}
      onLogout={async () => {
        await logout();
      }}
      onRefresh={refresh}
    />
  );
}

function AccountContent({
  account,
  customer,
  onLogout,
  onRefresh,
}: {
  account: CustomerAccount | null;
  customer: TenantCustomer;
  onLogout: () => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<Tab>("orders");
  const ordersQuery = useCustomerOrdersQuery();
  const orders = (ordersQuery.data ?? []) as CustomerOrder[];
  const ordersLoading = ordersQuery.isLoading;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const profileForm = useForm<CustomerProfileFormValues>({
    resolver: zodResolver(customerProfileSchema),
    defaultValues: {
      name: customer.name ?? "",
      gender: (customer.gender as CustomerProfileFormValues["gender"]) ?? "",
    },
    mode: "onTouched",
  });

  const addressForm = useForm<CustomerAddressFormValues>({
    resolver: zodResolver(customerAddressFormSchema),
    defaultValues: {
      address: addressFromStored(customer.default_address as unknown as StoredAddress | null),
    },
    mode: "onTouched",
  });

  const address = useWatch({ control: addressForm.control, name: "address" });

  // Addresses saved before the 2-level model may only have a text label.
  // Parse it right-to-left against the API once to preselect province/ward;
  // anything unmatched ends up in the street field.
  useEffect(() => {
    const stored = customer.default_address as unknown as StoredAddress | null;
    if (!stored) return;
    if (address.provinceCode && address.wardCode) return;

    let cancelled = false;
    void parseStoredAddress(stored).then((parsed) => {
      if (cancelled) return;
      addressForm.setValue("address", {
        street: parsed.street || address.street,
        provinceCode: parsed.provinceCode,
        provinceName: parsed.provinceName,
        wardCode: parsed.wardCode,
        wardName: parsed.wardName,
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer.default_address, address.provinceCode, address.wardCode]);

  const handleProfileSave = profileForm.handleSubmit(async (values) => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await customerApi.put("/customer/profile", {
        name: values.name.trim(),
        gender: values.gender || null,
      });
      setMessage("Đã cập nhật hồ sơ");
      await onRefresh();
    } catch (err: unknown) {
      console.error("customer profile update failed", readApiError(err).status ?? "network");
      const mapped = mapLaravelErrors(readApiError(err).errors, CUSTOMER_PROFILE_FIELD_MAP);
      mapped.fields.forEach((field) => {
        profileForm.setError(field.path as keyof CustomerProfileFormValues, {
          type: "server",
          message: field.message,
        });
      });
      setError(mapped.unmapped[0] || "Không thể cập nhật hồ sơ");
    } finally {
      setSaving(false);
    }
  });

  const handleAddressSave = addressForm.handleSubmit(async (values) => {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      await customerApi.put("/customer/addresses", {
        address: {
          street: values.address.street.trim(),
          city: values.address.provinceName,
          ward: values.address.wardName,
          province_code: values.address.provinceCode,
          ward_code: values.address.wardCode,
        },
      });
      setMessage("Đã lưu địa chỉ giao hàng");
      await onRefresh();
    } catch (err: unknown) {
      console.error("customer address update failed", readApiError(err).status ?? "network");
      const mapped = mapLaravelErrors(readApiError(err).errors, CUSTOMER_ADDRESS_FIELD_MAP);
      mapped.fields.forEach((field) => {
        addressForm.setError(field.path as keyof CustomerAddressFormValues, {
          type: "server",
          message: field.message,
        });
      });
      setError(mapped.unmapped[0] || "Không thể lưu địa chỉ");
    } finally {
      setSaving(false);
    }
  });

  return (
    <div className="container mx-auto py-10 px-4 md:px-6 max-w-6xl min-h-[70vh]">
      <h1 className="text-3xl font-bold mb-8 text-tenant-primary">Tài khoản của tôi</h1>

      <div className="flex flex-col md:flex-row gap-8">
        <aside className="w-full md:w-64 flex-shrink-0">
          <div className="bg-tenant-background rounded-lg p-6 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-tenant-primary/10 rounded-full flex items-center justify-center text-tenant-primary">
                <User size={24} />
              </div>
              <div>
                <p className="font-semibold text-tenant-foreground">{customer.name}</p>
                <p className="text-sm text-gray-500">{account?.email}</p>
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { key: "orders" as Tab, label: "Lịch sử đơn hàng", icon: Package },
              { key: "address" as Tab, label: "Địa chỉ giao hàng", icon: MapPin },
              { key: "profile" as Tab, label: "Hồ sơ", icon: User },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => {
                  setActiveTab(key);
                  setError("");
                  setMessage("");
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left rounded-md transition-colors ${
                  activeTab === key
                    ? "bg-tenant-primary/10 text-tenant-primary font-medium"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Icon size={20} />
                {label}
              </button>
            ))}
            <button
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-4 py-3 text-left rounded-md text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut size={20} />
              Đăng xuất
            </button>
          </nav>
        </aside>

        <main className="flex-1 space-y-4">
          {message && <p className="text-sm text-green-600">{message}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}

          {activeTab === "orders" &&
            (ordersQuery.isError ? (
              <div className="bg-tenant-surface rounded-lg border border-dashed border-gray-300 px-6 py-16 text-center text-sm text-red-600">
                Không thể tải lịch sử đơn hàng
              </div>
            ) : ordersLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-5 h-5 animate-spin text-tenant-primary" />
              </div>
            ) : orders.length === 0 ? (
              <div className="bg-tenant-surface rounded-lg border border-dashed border-gray-300 px-6 py-16 text-center">
                <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <h2 className="font-semibold text-tenant-foreground">Không có dữ liệu</h2>
                <p className="text-sm text-gray-500 mt-1">Bạn chưa có đơn hàng nào.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-tenant-surface rounded-lg border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-tenant-foreground">{order.order_number}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(order.created_at).toLocaleDateString("vi-VN")} ·{" "}
                        {order.items?.length ?? 0} sản phẩm
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-tenant-foreground">
                        {formatMoney(order.grand_total)}
                      </p>
                      <span className="text-xs rounded-full bg-gray-100 px-2 py-0.5 text-gray-600">
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {activeTab === "address" && (
            <form
              onSubmit={handleAddressSave}
              noValidate
              className="bg-tenant-surface rounded-lg border border-gray-200 p-6 space-y-4"
            >
              <h2 className="font-semibold text-tenant-foreground">Địa chỉ giao hàng mặc định</h2>
              <Controller
                control={addressForm.control}
                name="address"
                render={({ field }) => (
                  <AddressFields
                    value={field.value}
                    onChange={field.onChange}
                    required
                    idPrefix="account-address"
                    inputClassName={inputClass}
                    labelClassName="block text-sm font-medium text-gray-700 mb-1"
                    streetPlaceholder="Đường / số nhà"
                    errors={{
                      street: addressForm.formState.errors.address?.street?.message,
                      province: addressForm.formState.errors.address?.provinceCode?.message,
                      ward: addressForm.formState.errors.address?.wardCode?.message,
                    }}
                  />
                )}
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {saving ? "Đang lưu..." : "Lưu địa chỉ"}
              </button>
            </form>
          )}

          {activeTab === "profile" && (
            <div className="space-y-6">
              <form
                onSubmit={handleProfileSave}
                noValidate
                className="bg-tenant-surface rounded-lg border border-gray-200 p-6 space-y-4"
              >
                <h2 className="font-semibold text-tenant-foreground">Hồ sơ</h2>
                <div>
                  <label htmlFor="account-profile-name" className="block text-sm font-medium text-gray-700 mb-1">
                    Họ tên
                  </label>
                  <input
                    id="account-profile-name"
                    aria-invalid={profileForm.formState.errors.name ? true : undefined}
                    aria-describedby={
                      profileForm.formState.errors.name ? "account-profile-name-error" : undefined
                    }
                    className={inputClass}
                    {...profileForm.register("name")}
                  />
                  {profileForm.formState.errors.name ? (
                    <p id="account-profile-name-error" role="alert" className="mt-1 text-xs text-rose-600">
                      {profileForm.formState.errors.name.message}
                    </p>
                  ) : null}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input readOnly value={account?.email ?? ""} className={`${inputClass} bg-gray-50`} />
                </div>
                <div>
                  <label htmlFor="account-profile-gender" className="block text-sm font-medium text-gray-700 mb-1">
                    Giới tính
                  </label>
                  <select id="account-profile-gender" className={inputClass} {...profileForm.register("gender")}>
                    <option value="">Không chọn</option>
                    <option value="male">Nam</option>
                    <option value="female">Nữ</option>
                    <option value="other">Khác</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? "Đang lưu..." : "Cập nhật hồ sơ"}
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
