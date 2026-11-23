"use client";

import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { getApiBaseUrl } from "@/lib/api";
import { clearSsoToken, getSsoToken, setSsoToken } from "@/lib/customerApi";

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900";

function SsoContent() {
  const params = useSearchParams();
  const domain = params.get("domain") ?? "";
  const state = params.get("state") ?? "";
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ email: "", password: "" });

  const requestCode = useCallback(
    (token: string) => {
      axios
        .post(
          `${getApiBaseUrl()}/customer/sso/code`,
          { domain, state },
          { headers: { Authorization: `Bearer ${token}` } },
        )
        .then((res) => {
          window.location.href = res.data.redirect_url;
        })
        .catch((err: unknown) => {
          if ((err as { response?: { status?: number } }).response?.status === 401) {
            clearSsoToken();
          }
          setError(
            (err as { response?: { data?: { message?: string } } }).response?.data
              ?.message || "Không thể tạo phiên đăng nhập cho cửa hàng.",
          );
          setChecking(false);
        });
    },
    [domain, state],
  );

  useEffect(() => {
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;
      if (!domain) {
        setError("Thiếu thông tin cửa hàng.");
        setChecking(false);
        return;
      }
      const ssoToken = getSsoToken();
      if (!ssoToken) {
        setChecking(false);
        return;
      }
      requestCode(ssoToken);
    });

    return () => {
      cancelled = true;
    };
  }, [domain, requestCode]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    axios
      .post(`${getApiBaseUrl()}/customer/sso/login`, form)
      .then((res) => {
        setSsoToken(res.data.token);
        requestCode(res.data.token);
      })
      .catch((err: unknown) => {
        setError(
          (err as { response?: { data?: { message?: string } } }).response?.data
            ?.message || "Thông tin đăng nhập không chính xác.",
        );
        setSubmitting(false);
      });
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Đăng nhập tập trung</h1>
        <p className="text-sm text-gray-500 mt-1">
          Đăng nhập một lần để tiếp tục vào cửa hàng.
        </p>

        {checking ? (
          <p className="mt-8 text-sm text-gray-500">Đang kiểm tra phiên đăng nhập...</p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu</label>
              <input
                type="password"
                required
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                className={inputClass}
              />
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Đang đăng nhập..." : "Đăng nhập và tiếp tục"}
            </button>
          </form>
        )}

        {error && checking && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}

export default function CustomerSsoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex items-center justify-center text-sm text-gray-500">
          Đang tải...
        </div>
      }
    >
      <SsoContent />
    </Suspense>
  );
}
