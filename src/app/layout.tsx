import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { QueryProvider } from "@/components/providers/QueryProvider";
import "./globals.css";

/**
 * The merchant admin deliberately uses one bright canvas (dark sidebar + light
 * content) on every device, so `admin` is excluded from the OS dark-mode class.
 * Auth, superadmin and subscription still follow the OS preference.
 * It lives in the root layout because React 19 never executes a `<script>`
 * rendered on the client, and the root layout is not re-rendered during client
 * navigation.
 */
const SYSTEM_THEME_SCRIPT = `try{var m=window.matchMedia('(prefers-color-scheme: dark)');var p=location.pathname.split('/')[1];if(p==='admin'){document.documentElement.classList.remove('dark');}else if(m.matches&&(p==='auth'||p==='superadmin'||p==='subscription')){document.documentElement.classList.add('dark');}}catch(e){}`;

const inter = Inter({
  subsets: ["vietnamese"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Tenantify",
  description: "E-commerce Multi-Tenant Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${inter.variable} h-full antialiased font-sans`}
    >
      <body className="min-h-full flex flex-col">
        <script dangerouslySetInnerHTML={{ __html: SYSTEM_THEME_SCRIPT }} />
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
