"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { useAdminInvalidate, useAdminListQuery } from "@/lib/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

type StaffMember = {
  id: number;
  role: "owner" | "admin" | "staff";
  user: { id: number; name: string; email: string };
};

export default function StaffPage() {
  const { can, loading: accessLoading } = useAdminAccess();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });

  const staffQuery = useAdminListQuery("staff", undefined, !accessLoading && can("staff.manage"));
  const invalidateAdmin = useAdminInvalidate();
  const staff: StaffMember[] = unwrapList<StaffMember>(staffQuery.data);
  const loading = staffQuery.isLoading;

  useEffect(() => {
    if (staffQuery.isError) toast.error("Không thể tải danh sách nhân viên.");
  }, [staffQuery.isError]);

  const addStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/admin/staff", form);
      setForm({ name: "", email: "", password: "" });
      toast.success("Đã tạo tài khoản nhân viên.");
      invalidateAdmin("staff");
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      toast.error(message || "Không thể tạo tài khoản nhân viên.");
    } finally {
      setSubmitting(false);
    }
  };

  const removeStaff = async (member: StaffMember) => {
    if (!window.confirm(`Gỡ ${member.user.name} khỏi cửa hàng này?`)) return;
    try {
      await api.delete(`/admin/staff/${member.id}`);
      toast.success("Đã gỡ thành viên khỏi cửa hàng.");
      invalidateAdmin("staff");
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      toast.error(message || "Không thể gỡ thành viên.");
    }
  };

  if (accessLoading || (can("staff.manage") && loading)) return <p className="text-sm text-slate-500">Đang tải...</p>;
  if (!can("staff.manage")) return <p className="text-sm text-slate-600">Bạn không có quyền quản lý nhân viên.</p>;

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Quản lý nhân viên</h1>
        <p className="mt-1 text-sm text-slate-500">Tạo tài khoản nhân viên và quản lý quyền truy cập cửa hàng.</p>
      </header>

      <form onSubmit={addStaff} className="grid gap-4 rounded-xl border bg-white p-5 md:grid-cols-4">
        <label className="text-sm font-medium text-slate-700">
          Họ tên
          <input required maxLength={255} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-md border px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Email đăng nhập
          <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-md border px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Mật khẩu tạm (tối thiểu 8 ký tự)
          <input required minLength={8} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1 w-full rounded-md border px-3 py-2 font-normal" />
        </label>
        <button disabled={submitting} className="self-end rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
          {submitting ? "Đang tạo..." : "Tạo nhân viên"}
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b px-5 py-4 font-medium text-slate-900">Thành viên cửa hàng</div>
        {staff.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">Chưa có thành viên.</p>
        ) : (
          <ul className="divide-y">
            {staff.map((member) => (
              <li key={member.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <p className="font-medium text-slate-900">{member.user.name}</p>
                  <p className="text-sm text-slate-500">{member.user.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">{member.role}</span>
                  {member.role !== "owner" && (
                    <button onClick={() => removeStaff(member)} className="text-sm text-red-600 hover:text-red-700">Gỡ khỏi cửa hàng</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
