"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Gift, Package, ShieldCheck, Sparkles, Store } from "lucide-react";
import api from "@/lib/api";

const FEATURES = [
  {
    icon: Package,
    title: "Theo dõi đơn hàng",
    description: "Xem trạng thái và lịch sử mua sắm ở mọi cửa hàng trong hệ thống.",
  },
  {
    icon: ShieldCheck,
    title: "Đăng nhập một lần",
    description: "Tài khoản chung (SSO) giúp bạn vào nhanh mà không phải tạo lại.",
  },
  {
    icon: Gift,
    title: "Ưu đãi thành viên",
    description: "Nhận thông báo khuyến mãi và tích điểm ngay tại cửa hàng.",
  },
];

interface StorefrontAuthShellProps {
  children: React.ReactNode;
  storeName?: string;
}

export default function StorefrontAuthShell({
  children,
  storeName: providedStoreName,
}: StorefrontAuthShellProps) {
  const [resolvedName, setResolvedName] = useState("");

  useEffect(() => {
    if (providedStoreName) return;

    let active = true;

    api
      .get("/tenant-info")
      .then((res) => {
        const info = res.data ?? {};
        if (active) setResolvedName(info.name || info.store_name || "");
      })
      .catch(() => {
        // The generic label is fine when tenant info is unavailable.
      });

    return () => {
      active = false;
    };
  }, [providedStoreName]);

  const storeName = providedStoreName || resolvedName || "Cửa hàng";

  return (
    <div className="sf-canvas relative isolate min-h-screen overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-gradient-to-b from-tenant-primary/10 via-white/40 to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-44 top-24 -z-10 h-96 w-96 rounded-full bg-tenant-primary/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-44 bottom-0 -z-10 h-80 w-80 rounded-full bg-tenant-primary/5 blur-3xl"
      />

      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="group inline-flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-tenant-primary text-white shadow-lg shadow-tenant-primary/25 transition-transform group-hover:-translate-y-0.5">
              <Store className="h-5 w-5" />
            </span>
            <span className="max-w-[12rem] truncate text-lg font-black tracking-tight text-slate-900">
              {storeName}
            </span>
          </Link>

          <Link
            href="/collections/all"
            className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-slate-500 transition-colors hover:text-tenant-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2"
          >
            <span className="hidden sm:inline">Tiếp tục mua sắm</span>
            <span className="sr-only sm:hidden">Tiếp tục mua sắm</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-16 lg:py-14">
          <section className="hidden lg:block">
            <span className="inline-flex items-center gap-2 rounded-full border border-tenant-primary/20 bg-white/80 px-3 py-1 text-xs font-semibold text-tenant-primary shadow-sm backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Tài khoản khách hàng
            </span>
            <h2 className="mt-5 text-4xl font-black leading-[1.08] tracking-tight text-slate-900 xl:text-[2.75rem]">
              Một tài khoản.
              <br />
              <span className="text-tenant-primary">Mọi cửa hàng.</span>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-500">
              Đăng nhập để theo dõi đơn hàng, lưu địa chỉ giao hàng và nhận ưu đãi riêng từ{" "}
              {storeName}.
            </p>

            <ul className="mt-8 max-w-md space-y-3">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <li
                  key={title}
                  className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white/75 p-4 shadow-sm shadow-slate-900/[0.02] backdrop-blur"
                >
                  <span className="sf-tint flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-tenant-primary ring-1 ring-tenant-primary/10">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="w-full max-w-md justify-self-center lg:max-w-none">{children}</div>
        </div>

        <footer className="border-t border-slate-200/60 py-5">
          <div className="flex flex-col items-center justify-between gap-2 text-xs text-slate-500 sm:flex-row">
            <p>
              © {new Date().getFullYear()} {storeName}. Bảo lưu mọi quyền.
            </p>
            <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <Link
                href="/policies/privacy-policy"
                className="transition-colors hover:text-tenant-primary"
              >
                Bảo mật
              </Link>
              <Link
                href="/policies/return-policy"
                className="transition-colors hover:text-tenant-primary"
              >
                Đổi trả
              </Link>
              <Link href="/contact" className="transition-colors hover:text-tenant-primary">
                Liên hệ
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}
