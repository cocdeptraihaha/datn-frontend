import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isShopHostname, normalizeConfiguredDomain, splitHostHeader } from "@/lib/host-guard";
import RefundRecipientPage from "@/features/storefront/refunds/RefundRecipientPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Thông tin nhận hoàn tiền",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ store: string }> }) {
  const { store } = await params;
  const requestHeaders = await headers();
  const { hostname } = splitHostHeader(requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"));
  const root = normalizeConfiguredDomain(process.env.NEXT_PUBLIC_ROOT_DOMAIN, "localhost");
  const platform = normalizeConfiguredDomain(process.env.NEXT_PUBLIC_PLATFORM_DOMAIN, `platform.${root}`);

  // Middleware's host-derived rewrite is the only supported entry point.
  // Do not accept an arbitrary store path on the platform or another shop's host.
  if (store !== hostname || !isShopHostname(hostname, root, platform)) notFound();

  return <RefundRecipientPage shopHost={hostname} />;
}
