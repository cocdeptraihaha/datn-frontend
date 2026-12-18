"use client";

import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Bell, Loader2, LogIn, LogOut, MapPin, Package, User } from "lucide-react";
import {
  CustomerAccount,
  TenantCustomer,
  useCustomerAuth,
} from "@/components/storefront/CustomerAuthProvider";
import { useCustomerLogin } from "@/components/storefront/CustomerLoginProvider";
import AddressFields from "@/components/address/AddressFields";
import { OrderHistoryTable } from "@/components/storefront/OrderHistoryTable";
import { OrderReceiptActions } from "@/components/storefront/OrderReceiptActions";
import {
  OrderResumePaymentButton,
  type CustomerOrderWithPayment,
} from "@/components/storefront/OrderResumePaymentButton";
import { PaymentNoticesPanel } from "@/components/storefront/PaymentNoticesPanel";
import { getRequestedTenantHost } from "@/lib/api";
import customerApi from "@/lib/customerApi";
import {
  isCustomerOrderAccessError,
  useCustomerOrderDetailQuery,
  useCustomerOrderHistoryQuery,
} from "@/lib/queries";
import type {
  CustomerHistoryOrder,
  CustomerOrderHistoryFilters,
} from "@/lib/queries";
import {
  FINANCIAL_STATUS,
  FULFILLMENT_STATUS,
  ORDER_STATUS,
  statusMeta,
} from "@/lib/orderStatus";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import Link from "next/link";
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

const formatMoney = (value: number | string) =>
  Number(value).toLocaleString("vi-VN", { style: "currency", currency: "VND" });

function OrderStatuses({ order }: { order: CustomerHistoryOrder }) {
  const rows: Array<{ label: string; value: string }> = [
    {
      label: "Đơn hàng",
      value: order.status
        ? statusMeta(ORDER_STATUS, order.status).label
        : "Chưa có thông tin",
    },
    {
      label: "Giao hàng",
      value: order.fulfillment_status
        ? statusMeta(FULFILLMENT_STATUS, order.fulfillment_status).label
        : "Chưa có thông tin",
    },
    {
      label: "Thanh toán",
      value: order.financial_status
        ? statusMeta(FINANCIAL_STATUS, order.financial_status).label
        : "Chưa có thông tin",
    },
  ];

  return (
    <dl className="mt-3 grid w-full basis-full grid-cols-1 gap-2 text-left text-sm sm:grid-cols-3">
      {rows.map((row) => (
        <div
          key={row.label}
          className="rounded-md border border-tenant-foreground/10 bg-tenant-background px-3 py-2"
        >
          <dt className="text-tenant-foreground/80">{row.label}</dt>
          <dd className="mt-0.5 font-semibold text-tenant-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function OrderDetail({ orderNumber }: { orderNumber: string }) {
  const detailQuery = useCustomerOrderDetailQuery(orderNumber);

  if (detailQuery.isLoading) {
    return (
      <div className="mt-3 flex items-center gap-2 border-t border-tenant-foreground/10 pt-3 text-sm text-tenant-foreground/70">
        <Loader2 className="h-4 w-4 animate-spin text-tenant-foreground" />
        Đang tải chi tiết đơn hàng
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        <p>Không thể tải chi tiết đơn hàng</p>
        <button
          type="button"
          onClick={() => detailQuery.refetch()}
          className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
        >
          Thử lại
        </button>
      </div>
    );
  }

  const order = detailQuery.data;

  return (
    <div className="mt-3 space-y-2 border-t border-tenant-foreground/10 pt-3">
      {order.items && order.items.length > 0 ? (
        <ul className="space-y-1">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-tenant-foreground">
                {item.product_name} × {item.quantity}
              </span>
              <span className="text-tenant-foreground/80">
                {item.total !== undefined && item.total !== null ? formatMoney(item.total) : "—"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-tenant-foreground/70">Đơn hàng chưa có chi tiết sản phẩm.</p>
      )}
      <div className="flex items-center justify-between border-t border-tenant-foreground/10 pt-2 text-sm font-semibold text-tenant-foreground">
        <span>Tổng cộng</span>
        <span>{formatMoney(order.grand_total)}</span>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm text-tenant-foreground placeholder:text-tenant-foreground/50 read-only:bg-tenant-background focus:border-tenant-primary focus:outline-none focus:ring-2 focus:ring-tenant-primary/20";

type Tab = "orders" | "profile" | "address" | "notices";

const addressFromStored = (stored: StoredAddress | null): AddressValue => ({
  street: stored?.street ?? stored?.address ?? "",
  provinceCode: stored?.province_code ?? null,
  provinceName: stored?.city ?? "",
  wardCode: stored?.ward_code ?? null,
  wardName: stored?.ward ?? "",
});

function StoreHomeLink() {
  return (
    <Link
      href="/"
      className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-tenant-foreground underline underline-offset-2 transition-colors hover:bg-tenant-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-background"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Quay lại cửa hàng
    </Link>
  );
}

export default function AccountPage() {
  const { account, customer, loading, logout, refresh } = useCustomerAuth();
  const { openLogin } = useCustomerLogin();

  if (loading) {
    return (
      <div className="container mx-auto py-16 px-4 max-w-6xl flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-tenant-foreground" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="container mx-auto py-16 px-4 max-w-md min-h-[60vh]">
        <StoreHomeLink />
        <div className="rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-8 text-center shadow-sm">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-tenant-primary text-tenant-primary-foreground">
            <LogIn className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-bold text-tenant-foreground">Đăng nhập để xem tài khoản</h1>
          <p className="mt-2 text-sm text-tenant-foreground/70">
            Theo dõi đơn hàng, lưu địa chỉ giao hàng và quản lý hồ sơ của bạn.
          </p>
          <button
            type="button"
            onClick={openLogin}
            className="mt-6 w-full rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground hover:opacity-90"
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
  const tenantKey = getRequestedTenantHost() ?? "";
  const [activeTab, setActiveTab] = useState<Tab>("orders");
  const [ordersPage, setOrdersPage] = useState(1);
  const [orderSearchDraft, setOrderSearchDraft] = useState("");
  const [appliedOrderNumber, setAppliedOrderNumber] = useState<string | null>(null);
  const [orderFilters, setOrderFilters] = useState<CustomerOrderHistoryFilters>({});
  const ordersQuery = useCustomerOrderHistoryQuery(
    ordersPage,
    activeTab === "orders",
    appliedOrderNumber,
    orderFilters,
  );
  const orders = ordersQuery.data?.orders ?? [];
  const pageInfo = ordersQuery.data?.pageInfo ?? null;
  const ordersLoading = ordersQuery.isLoading;
  const trimmedOrderSearch = orderSearchDraft.trim();
  const isOrderSearchActive = appliedOrderNumber !== null;
  const hasStatusFilters = Boolean(
    orderFilters.status ||
      orderFilters.fulfillment_status ||
      orderFilters.financial_status,
  );
  const hasOrderFilters = Boolean(
    hasStatusFilters ||
      (orderFilters.sort !== undefined && orderFilters.sort !== "newest"),
  );
  const ordersEmpty = ordersQuery.isSuccess && orders.length === 0;
  const orderFilterNoMatch = hasStatusFilters && ordersEmpty;
  const orderSearchNotFound =
    isOrderSearchActive &&
    !hasStatusFilters &&
    ordersQuery.isSuccess &&
    orders.length === 0;

  const handleOrderSearchClear = () => {
    setOrderSearchDraft("");
    setAppliedOrderNumber(null);
    setOrdersPage(1);
  };

  const handleOrderFilterChange = (
    key: "status" | "fulfillment_status" | "financial_status",
    value: string,
  ) => {
    setOrderFilters((current) => {
      const next: CustomerOrderHistoryFilters = { ...current };
      if (value) {
        next[key] = value;
      } else {
        delete next[key];
      }
      return next;
    });
    setOrdersPage(1);
  };

  const handleOrderSortChange = (value: string) => {
    setOrderFilters((current) => {
      const next: CustomerOrderHistoryFilters = { ...current };
      if (value === "oldest") {
        next.sort = "oldest";
      } else {
        delete next.sort;
      }
      return next;
    });
    setOrdersPage(1);
  };

  const handleOrderFiltersClear = () => {
    setOrderFilters({});
    setOrdersPage(1);
  };

  const toStatusOptions = (source: Record<string, { label: string }>) =>
    Object.entries(source).map(([value, meta]) => ({ value, label: meta.label }));

  const orderStatusOptions = toStatusOptions(ORDER_STATUS);
  const fulfillmentOptions = toStatusOptions(FULFILLMENT_STATUS);
  const financialOptions = toStatusOptions(FINANCIAL_STATUS);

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
      <StoreHomeLink />
      <h1 className="text-3xl font-bold mb-8 text-tenant-foreground">Tài khoản của tôi</h1>

      <div className="flex flex-col md:flex-row gap-8">
        <aside className="w-full md:w-64 flex-shrink-0">
          <div className="bg-tenant-background rounded-lg p-6 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-tenant-primary rounded-full flex items-center justify-center text-tenant-primary-foreground">
                <User size={24} />
              </div>
              <div>
                <p className="font-semibold text-tenant-foreground">{customer.name}</p>
                <p className="text-sm text-tenant-foreground/70">{account?.email}</p>
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { key: "orders" as Tab, label: "Lịch sử đơn hàng", icon: Package },
              { key: "notices" as Tab, label: "Thông báo thanh toán", icon: Bell },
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
                    ? "bg-tenant-primary text-tenant-primary-foreground font-medium"
                    : "text-tenant-foreground/80 hover:bg-tenant-background"
                }`}
              >
                <Icon size={20} />
                {label}
              </button>
            ))}
            <button
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-4 py-3 text-left rounded-md bg-red-50 text-red-700 hover:bg-red-100 transition-colors"
            >
              <LogOut size={20} />
              Đăng xuất
            </button>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 space-y-4">
          {message && <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}
          {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          {activeTab === "orders" && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="text-xl font-semibold text-tenant-foreground">Lịch sử đơn hàng</h2>
                {ordersQuery.isSuccess && (
                  <p className="text-sm text-tenant-foreground/70">
                    {ordersQuery.data?.pageInfo?.total ?? orders.length} đơn hàng
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-4 xl:grid-cols-3">
                <form
                  role="search"
                  aria-label="Tìm theo mã đơn hàng"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const nextOrderNumber = orderSearchDraft.trim().toUpperCase();
                    setAppliedOrderNumber(nextOrderNumber === "" ? null : nextOrderNumber);
                    setOrdersPage(1);
                  }}
                  className="min-w-0 space-y-4 xl:col-span-1"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor="order-number-search"
                        className="mb-1 block text-sm font-medium text-tenant-foreground"
                      >
                        Tìm theo mã đơn hàng
                      </label>
                      <input
                        id="order-number-search"
                        type="search"
                        value={orderSearchDraft}
                        onChange={(event) => setOrderSearchDraft(event.target.value)}
                        placeholder="ORD-..."
                        autoComplete="off"
                        className="min-h-11 w-full rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground placeholder:text-tenant-foreground/50 focus:border-tenant-primary focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="min-h-11 rounded-md bg-tenant-primary px-4 text-sm font-medium text-tenant-primary-foreground hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                      >
                        Tìm
                      </button>
                      {(isOrderSearchActive || trimmedOrderSearch !== "") && (
                        <button
                          type="button"
                          onClick={handleOrderSearchClear}
                          className="min-h-11 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-4 text-sm font-medium text-tenant-foreground hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                        >
                          Xóa tìm kiếm
                        </button>
                      )}
                    </div>
                  </div>
                  <p aria-live="polite" className="sr-only">
                    {isOrderSearchActive && appliedOrderNumber
                      ? `Đang lọc theo mã đơn hàng ${appliedOrderNumber}`
                      : ""}
                  </p>
                </form>
                <div className="min-w-0 space-y-3 xl:col-span-2">
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-tenant-foreground">
                      Đơn hàng
                      <select
                        value={orderFilters.status ?? ""}
                        onChange={(event) => handleOrderFilterChange("status", event.target.value)}
                        className="min-h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                      >
                        <option value="">Tất cả</option>
                        {orderStatusOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-tenant-foreground">
                      Giao hàng
                      <select
                        value={orderFilters.fulfillment_status ?? ""}
                        onChange={(event) =>
                          handleOrderFilterChange("fulfillment_status", event.target.value)
                        }
                        className="min-h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                      >
                        <option value="">Tất cả</option>
                        {fulfillmentOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-tenant-foreground">
                      Thanh toán
                      <select
                        value={orderFilters.financial_status ?? ""}
                        onChange={(event) =>
                          handleOrderFilterChange("financial_status", event.target.value)
                        }
                        className="min-h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                      >
                        <option value="">Tất cả</option>
                        {financialOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-tenant-foreground">
                      Sắp xếp
                      <select
                        value={orderFilters.sort ?? "newest"}
                        onChange={(event) => handleOrderSortChange(event.target.value)}
                        className="min-h-11 w-full min-w-0 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 text-sm text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                      >
                        <option value="newest">Mới nhất</option>
                        <option value="oldest">Cũ nhất</option>
                      </select>
                    </label>
                  </div>
                  {hasOrderFilters && (
                    <div>
                      <button
                        type="button"
                        onClick={handleOrderFiltersClear}
                        className="min-h-11 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-4 text-sm font-medium text-tenant-foreground hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                      >
                        Xóa bộ lọc
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === "orders" &&
            (orderFilterNoMatch ? (
              <div className="bg-tenant-surface rounded-lg border border-dashed border-tenant-foreground/10 px-6 py-16 text-center">
                <Package className="w-10 h-10 text-tenant-foreground/30 mx-auto mb-3" />
                <h2 className="font-semibold text-tenant-foreground">
                  Không có đơn hàng phù hợp với bộ lọc
                </h2>
              </div>
            ) : orderSearchNotFound ? (
              <div className="bg-tenant-surface rounded-lg border border-dashed border-tenant-foreground/10 px-6 py-16 text-center">
                <Package className="w-10 h-10 text-tenant-foreground/30 mx-auto mb-3" />
                <h2 className="font-semibold text-tenant-foreground">
                  Không tìm thấy đơn hàng theo mã này
                </h2>
              </div>
            ) : ordersQuery.isError &&
              (!ordersQuery.data || isCustomerOrderAccessError(ordersQuery.error)) ? (
              <div className="rounded-lg border border-dashed border-red-200 bg-red-50 px-6 py-16 text-center text-sm text-red-700">
                <p>Không thể tải lịch sử đơn hàng</p>
                <button
                  type="button"
                  onClick={() => ordersQuery.refetch()}
                  className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
                >
                  Thử lại
                </button>
              </div>
            ) : ordersLoading ? (
              <div aria-live="polite" className="flex items-center justify-center gap-2 py-10 text-sm text-tenant-foreground/70">
                <Loader2 className="w-5 h-5 animate-spin text-tenant-foreground" />
                Đang tải lịch sử đơn hàng
              </div>
            ) : orders.length === 0 ? (
              <div className="bg-tenant-surface rounded-lg border border-dashed border-tenant-foreground/10 px-6 py-16 text-center">
                <Package className="w-10 h-10 text-tenant-foreground/30 mx-auto mb-3" />
                <h2 className="font-semibold text-tenant-foreground">Bạn chưa có đơn hàng nào</h2>
                <Link
                  href="/collections"
                  className="mt-4 inline-block rounded-md bg-tenant-primary px-4 py-2 text-sm font-medium text-tenant-primary-foreground"
                >
                  Mua sắm ngay
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <OrderHistoryTable
                  orders={orders}
                  renderAction={(order) => (
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Dialog>
                        <DialogTrigger asChild>
                          <button
                            type="button"
                            className="min-h-11 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-sm font-medium text-tenant-foreground hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                          >
                            Chi tiết
                          </button>
                        </DialogTrigger>
                        <DialogContent className="app-light max-h-[85dvh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto bg-tenant-surface text-tenant-foreground">
                          <DialogHeader>
                            <DialogTitle>Chi tiết đơn hàng</DialogTitle>
                            <DialogDescription className="text-tenant-foreground/70">Mã đơn {order.order_number}</DialogDescription>
                          </DialogHeader>
                          <OrderStatuses order={order} />
                          <OrderDetail orderNumber={order.order_number} />
                        </DialogContent>
                      </Dialog>
                      <OrderResumePaymentButton
                        order={order as CustomerOrderWithPayment}
                      />
                      <OrderReceiptActions order={order} />
                    </div>
                  )}
                />
                {pageInfo && pageInfo.lastPage > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setOrdersPage((page) => Math.max(1, page - 1))}
                      disabled={pageInfo.page <= 1}
                      className="rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-sm font-medium text-tenant-foreground hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Trước
                    </button>
                    <span className="text-sm text-tenant-foreground/70">
                      Trang {pageInfo.page}/{pageInfo.lastPage}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setOrdersPage((page) => Math.min(pageInfo.lastPage, page + 1))
                      }
                      disabled={pageInfo.page >= pageInfo.lastPage}
                      className="rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-sm font-medium text-tenant-foreground hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Sau
                    </button>
                  </div>
                )}
              </div>
            ))}

          {activeTab === "address" && (
            <form
              onSubmit={handleAddressSave}
              noValidate
              className="bg-tenant-surface rounded-lg border border-tenant-foreground/10 p-6 space-y-4"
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
                    storefront
                    idPrefix="account-address"
                    inputClassName={inputClass}
                    labelClassName="block text-sm font-medium text-tenant-foreground mb-1"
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
                className="rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {saving ? "Đang lưu..." : "Lưu địa chỉ"}
              </button>
            </form>
          )}

          {activeTab === "notices" && (
            <PaymentNoticesPanel
              tenantKey={tenantKey}
              customerId={customer.id}
              accountId={account?.id ?? null}
            />
          )}

          {activeTab === "profile" && (
            <div className="space-y-6">
              <form
                onSubmit={handleProfileSave}
                noValidate
                className="bg-tenant-surface rounded-lg border border-tenant-foreground/10 p-6 space-y-4"
              >
                <h2 className="font-semibold text-tenant-foreground">Hồ sơ</h2>
                <div>
                  <label htmlFor="account-profile-name" className="block text-sm font-medium text-tenant-foreground mb-1">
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
                  <label className="block text-sm font-medium text-tenant-foreground mb-1">Email</label>
                  <input readOnly value={account?.email ?? ""} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="account-profile-gender" className="block text-sm font-medium text-tenant-foreground mb-1">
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
                  className="rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground hover:opacity-90 disabled:opacity-50"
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
