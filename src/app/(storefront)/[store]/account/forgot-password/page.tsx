"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import customerApi from "@/lib/customerApi";

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-tenant-primary";

export default function CustomerForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");

    try {
      await customerApi.post("/customer/password/forgot", { email });
      setMessage("Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi.");
    } catch {
      setMessage("Không thể gửi yêu cầu. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto py-16 px-4 max-w-md min-h-[70vh]">
      <div className="bg-white rounded-lg border border-gray-200 p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Quên mật khẩu</h1>
        <p className="text-sm text-gray-500 mt-1">
          Nhập email tài khoản để nhận liên kết đặt lại mật khẩu.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </div>

          {message && <p className="text-sm text-gray-600">{message}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? "Đang gửi..." : "Gửi liên kết"}
          </button>
        </form>

        <p className="mt-6 text-sm text-gray-600">
          <Link href="/account/login" className="text-tenant-primary font-medium">
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
