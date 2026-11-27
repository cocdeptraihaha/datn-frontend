import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { AppThemeProvider } from "@/components/ui/app-theme";
import "./globals.css";

/**
 * Runs before the first paint so the Sáng/Tối choice never flashes: the stored
 * preference wins, otherwise the operating system decides. The attribute only
 * drives the app shells — the storefront and the Puck preview reset their own
 * tokens to light in globals.css.
 */
const APP_THEME_SCRIPT = `try{var s=localStorage.getItem('app-theme'),m=window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.setAttribute('data-app-theme',s==='dark'||s==='light'?s:(m?'dark':'light'));}catch(e){}`;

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
        <script dangerouslySetInnerHTML={{ __html: APP_THEME_SCRIPT }} />
        <AppThemeProvider>
          <QueryProvider>{children}</QueryProvider>
        </AppThemeProvider>
      </body>
    </html>
  );
}
