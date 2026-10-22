"use client";

import { useEffect, useState } from "react";
import {
  Users,
  Search,
  RefreshCw,
  ShieldCheck,
  Building2,
  Mail,
  Calendar,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";

interface UserItem {
  id: number;
  name: string;
  email: string;
  is_super_admin: boolean;
  created_at: string;
  tenants: Array<{
    id: string;
    domains: Array<{ domain: string }>;
    pivot?: {
      role: string;
    };
  }>;
}

export default function SuperAdminUsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterSuperAdmin, setFilterSuperAdmin] = useState("");

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search) params.search = search;
      if (filterSuperAdmin) params.is_super_admin = filterSuperAdmin;

      const res = await api.get("/superadmin/users", { params });
      setUsers(res.data.data || res.data);
    } catch (error: unknown) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message || "Không thể tải danh sách người dùng");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      await fetchUsers();
    };
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterSuperAdmin]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchUsers();
  };

  const handleToggleSuperAdmin = async (user: UserItem) => {
    const nextVal = !user.is_super_admin;
    const confirmMsg = nextVal
      ? `Cấp quyền SUPER ADMIN cho tài khoản "${user.email}"?`
      : `Thu hồi quyền Super Admin của "${user.email}"?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await api.put(`/superadmin/users/${user.id}/super-admin`, {
        is_super_admin: nextVal,
      });
      toast.success(
        nextVal
          ? `Đã cấp quyền Super Admin cho ${user.email}`
          : `Đã thu hồi quyền Super Admin của ${user.email}`
      );
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, is_super_admin: nextVal } : u))
      );
    } catch (error: unknown) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message || "Thao tác phân quyền thất bại");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Users className="h-7 w-7 text-rose-600" />
            Quản Lý Người Dùng Hệ Thống
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Danh sách tất cả tài khoản đăng ký trên nền tảng, phân quyền Super Admin và các Store liên kết.
          </p>
        </div>

        <button
          onClick={fetchUsers}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-semibold text-slate-700 transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-rose-600" : ""}`} />
          Làm mới
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="w-full md:w-96 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo tên hoặc email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
          />
        </form>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={filterSuperAdmin}
            onChange={(e) => setFilterSuperAdmin(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          >
            <option value="">Tất cả quyền hạn</option>
            <option value="true">Chỉ Super Admin</option>
            <option value="false">Merchant / Người dùng thường</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-rose-600" />
            <p className="text-sm font-medium text-slate-500">Đang tải danh sách người dùng...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="py-16 text-center text-slate-500 space-y-2">
            <Users className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">Không tìm thấy người dùng</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Họ Tên & Email</th>
                  <th className="py-3.5 px-6">Quyền Quản Trị</th>
                  <th className="py-3.5 px-6">Stores Đang Quản Lý</th>
                  <th className="py-3.5 px-6">Ngày Đăng Ký</th>
                  <th className="py-3.5 px-6 text-right">Phân Quyền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-bold text-slate-900">{u.name}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Mail className="h-3 w-3" />
                        {u.email}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      {u.is_super_admin ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                          <ShieldCheck className="h-3.5 w-3.5" /> Super Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-medium">
                          User / Merchant
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-6">
                      {u.tenants && u.tenants.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 max-w-xs">
                          {u.tenants.map((t) => (
                            <span
                              key={t.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-medium"
                            >
                              <Building2 className="h-3 w-3" />
                              {t.id} ({t.pivot?.role || "owner"})
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Chưa có store</span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-500">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {new Date(u.created_at).toLocaleDateString("vi-VN")}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => handleToggleSuperAdmin(u)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                          u.is_super_admin
                            ? "bg-rose-50 text-rose-600 hover:bg-rose-100"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {u.is_super_admin ? "Hạ quyền" : "Cấp Super Admin"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
