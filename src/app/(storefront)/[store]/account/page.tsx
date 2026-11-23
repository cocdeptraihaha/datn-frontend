"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Loader2, LogOut, MapPin, Package, User } from "lucide-react";
import {
  CustomerAccount,
  TenantCustomer,
  useCustomerAuth,
} from "@/components/storefront/CustomerAuthProvider";
import customerApi from "@/lib/customerApi";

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

interface AddressForm {
  street: string;
  ward: string;
  district: string;
  city: string;
}

const EMPTY_ADDRESS: AddressForm = {
  street: "",
  ward: "",
  district: "",
  city: "",
};

const formatMoney = (value: number | string) =>
  Number(value).toLocaleString("vi-VN", { style: "currency", currency: "VND" });

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-tenant-primary";

type Tab = "orders" | "profile" | "address";

export default function AccountPage() {
  const router = useRouter();
  const { account, customer, loading, logout, refresh } = useCustomerAuth();

  useEffect(() => {
    if (!loading && !customer) {
      router.replace("/account/login");
    }
  }, [customer, loading, router]);

  if (loading || !customer) {
    return (
      <div className="container mx-auto py-16 px-4 max-w-6xl flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-tenant-primary" />
      </div>
    );
  }

  return (
    <AccountContent
      account={account}
      customer={customer}
      onLogout={async () => {
        await logout();
        router.replace("/account/login");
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
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [profile, setProfile] = useState({
    name: customer.name ?? "",
    gender: customer.gender ?? "",
  });
  const [passwords, setPasswords] = useState({
    current_password: "",
    password: "",
    password_confirmation: "",
  });
  const [address, setAddress] = useState<AddressForm>(() => ({
    ...EMPTY_ADDRESS,
    ...(customer.default_address ?? {}),
  }));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    customerApi
      .get("/customer/orders")
      .then((res) => {
        if (!cancelled) setOrders(res.data.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Không thể tải lịch sử đơn hàng");
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleProfileSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await customerApi.put("/customer/profile", {
        name: profile.name,
        gender: profile.gender || null,
      });
      setMessage("Đã cập nhật hồ sơ");
      await onRefresh();
    } catch {
      setError("Không thể cập nhật hồ sơ");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await customerApi.put("/customer/password", passwords);
      setPasswords({ current_password: "", password: "", password_confirmation: "" });
      setMessage("Đã đổi mật khẩu");
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { message?: string } } }).response?.data;
      setError(data?.message || "Không thể đổi mật khẩu");
    } finally {
      setSaving(false);
    }
  };

  const handleAddressSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await customerApi.put("/customer/addresses", { address });
      setMessage("Đã lưu địa chỉ giao hàng");
      await onRefresh();
    } catch {
      setError("Không thể lưu địa chỉ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container mx-auto py-10 px-4 md:px-6 max-w-6xl min-h-[70vh]">
      <h1 className="text-3xl font-bold mb-8 text-tenant-primary">Tài khoản của tôi</h1>

      <div className="flex flex-col md:flex-row gap-8">
        <aside className="w-full md:w-64 flex-shrink-0">
          <div className="bg-gray-50 rounded-lg p-6 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-tenant-primary/10 rounded-full flex items-center justify-center text-tenant-primary">
                <User size={24} />
              </div>
              <div>
                <p className="font-semibold text-gray-900">{customer.name}</p>
                <p className="text-sm text-gray-500">{account?.email}</p>
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { key: "orders" as Tab, label: "Lịch sử đơn hàng", icon: Package },
              { key: "address" as Tab, label: "Địa chỉ giao hàng", icon: MapPin },
              { key: "profile" as Tab, label: "Hồ sơ & mật khẩu", icon: User },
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
            (ordersLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-5 h-5 animate-spin text-tenant-primary" />
              </div>
            ) : orders.length === 0 ? (
              <div className="bg-white rounded-lg border border-dashed border-gray-300 px-6 py-16 text-center">
                <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <h2 className="font-semibold text-gray-800">Không có dữ liệu</h2>
                <p className="text-sm text-gray-500 mt-1">Bạn chưa có đơn hàng nào.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white rounded-lg border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-gray-900">{order.order_number}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(order.created_at).toLocaleDateString("vi-VN")} ·{" "}
                        {order.items?.length ?? 0} sản phẩm
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-gray-900">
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
            <form onSubmit={handleAddressSave} className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
              <h2 className="font-semibold text-gray-900">Địa chỉ giao hàng mặc định</h2>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Đường / số nhà</label>
                <input
                  required
                  value={address.street}
                  onChange={(event) => setAddress({ ...address, street: event.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(["ward", "district", "city"] as const).map((field) => (
                  <div key={field}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {field === "ward" ? "Phường/Xã" : field === "district" ? "Quận/Huyện" : "Tỉnh/Thành"}
                    </label>
                    <input
                      required
                      value={address[field]}
                      onChange={(event) => setAddress({ ...address, [field]: event.target.value })}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>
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
              <form onSubmit={handleProfileSave} className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
                <h2 className="font-semibold text-gray-900">Hồ sơ</h2>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Họ tên</label>
                  <input
                    required
                    value={profile.name}
                    onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input readOnly value={account?.email ?? ""} className={`${inputClass} bg-gray-50`} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Giới tính</label>
                  <select
                    value={profile.gender}
                    onChange={(event) => setProfile({ ...profile, gender: event.target.value })}
                    className={inputClass}
                  >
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

              <form onSubmit={handlePasswordSave} className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
                <h2 className="font-semibold text-gray-900">Đổi mật khẩu</h2>
                {(
                  [
                    ["current_password", "Mật khẩu hiện tại"],
                    ["password", "Mật khẩu mới"],
                    ["password_confirmation", "Nhập lại mật khẩu mới"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                    <input
                      type="password"
                      required
                      minLength={field === "current_password" ? undefined : 8}
                      value={passwords[field]}
                      onChange={(event) =>
                        setPasswords({ ...passwords, [field]: event.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                ))}
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? "Đang lưu..." : "Đổi mật khẩu"}
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
