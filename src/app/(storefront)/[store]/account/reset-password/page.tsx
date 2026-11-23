"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import customerApi from "@/lib/customerApi";

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-tenant-primary";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({
    token: params.get("token") ?? "",
    email: params.get("email") ?? "",
    password: "",
    password_confirmation: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (form.password !== form.password_confirmation) {
      setError("Mật khẩu xác nhận không khớp");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await customerApi.post("/customer/password/reset", form);
      router.replace("/account/login");
    } catch (err: unknown) {
      const data = (
        err as {
          response?: { data?: { message?: string; errors?: Record<string, string[]> } };
        }
      ).response?.data;
      setError(
        data?.errors
          ? Object.values(data.errors).flat()[0]
          : data?.message || "Liên kết không hợp lệ hoặc đã hết hạn.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-gray-900">Đặt lại mật khẩu</h1>
      <p className="text-sm text-gray-500 mt-1">Tạo mật khẩu mới cho tài khoản của bạn.</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(event) => updateField("email", event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu mới</label>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(event) => updateField("password", event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Nhập lại mật khẩu mới
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={form.password_confirmation}
            onChange={(event) =>
              updateField("password_confirmation", event.target.value)
            }
            className={inputClass}
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          {submitting ? "Đang lưu..." : "Đặt lại mật khẩu"}
        </button>
      </form>

      <p className="mt-6 text-sm text-gray-600">
        <Link href="/account/login" className="text-tenant-primary font-medium">
          Quay lại đăng nhập
        </Link>
      </p>
    </div>
  );
}

export default function CustomerResetPasswordPage() {
  return (
    <div className="container mx-auto py-16 px-4 max-w-md min-h-[70vh]">
      <Suspense
        fallback={
          <div className="bg-white rounded-lg border border-gray-200 p-8 text-sm text-gray-500">
            Đang tải...
          </div>
        }
      >
        <ResetForm />
      </Suspense>
    </div>
  );
}
