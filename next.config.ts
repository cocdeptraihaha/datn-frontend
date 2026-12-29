import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/refund/recipient",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Shipping is merged into the orders screen (fulfillment filters and
      // actions live there); keep old bookmarks working.
      { source: "/admin/shipments", destination: "/admin/orders", permanent: true },
    ];
  },
  images: {
    // shortcut: chỉ mở host dev (*.localhost, 127.0.0.1) + Unsplash mẫu;
    // production phải thay r2.dev bằng custom domain của bucket.
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "http", hostname: "localhost" },
      { protocol: "http", hostname: "**.localhost" },
      { protocol: "http", hostname: "127.0.0.1" },
      {
        protocol: "https",
        hostname: "pub-9adae20672074810a6136d2c7368d227.r2.dev",
        pathname: "/tenants/**",
      },
      {
        protocol: "https",
        hostname: "pub-9adae20672074810a6136d2c7368d227.r2.dev",
        pathname: "/catalogs/**",
      },
    ],
  },
};

export default nextConfig;
