"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Next.js "Preventing Flash Before Hydration": the server emits an executable
 * script while the client emits an inert text/plain copy with the same markup,
 * so hydration matches without losing the synchronous pre-paint execution.
 */
export function AppThemeScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export type AppThemeMode = "light" | "dark";

/** Per-browser preference for the admin shells (Merchant and Super Admin). */
export const APP_THEME_STORAGE_KEY = "app-theme";

const THEME_EVENT = "app-theme-change";

const systemPrefersDark = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

/** Stored choice wins; otherwise follow the operating system. */
export const resolveAppTheme = (): AppThemeMode => {
  if (typeof window === "undefined") return "light";

  try {
    const stored = window.localStorage.getItem(APP_THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Storage can be blocked (private mode); fall back to the system setting.
  }

  return systemPrefersDark() ? "dark" : "light";
};

/**
 * Applies the mode to `<html>`. The attribute drives the scoped dark token
 * layer in globals.css; it is also the only state the storefront and the Puck
 * preview read, so they can opt out with `data-app-theme-reset="light"`.
 */
export const applyAppTheme = (mode: AppThemeMode) => {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-app-theme", mode);
};

const subscribe = (onChange: () => void) => {
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);

  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onChange);
  };
};

const clientSnapshot = () => resolveAppTheme();
const serverSnapshot = (): AppThemeMode => "light";

type AppThemeContextValue = {
  mode: AppThemeMode;
  setMode: (mode: AppThemeMode) => void;
  toggle: () => void;
};

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

/**
 * Owns the Sáng/Tối preference for the app shells: persisted per browser,
 * falling back to the OS setting, and re-applied on client navigation because
 * the attribute lives on `<html>` and is never re-rendered by React.
 */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  // `useSyncExternalStore` keeps SSR and the first client render on "light"
  // (no hydration mismatch) and then adopts the stored/system value.
  const mode = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);

  useEffect(() => {
    applyAppTheme(mode);
  }, [mode]);

  const setMode = useCallback((next: AppThemeMode) => {
    try {
      window.localStorage.setItem(APP_THEME_STORAGE_KEY, next);
    } catch {
      // Persisting is best-effort; the session still switches immediately.
    }
    applyAppTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const toggle = useCallback(() => {
    setMode(resolveAppTheme() === "dark" ? "light" : "dark");
  }, [setMode]);

  return (
    <AppThemeContext.Provider value={{ mode, setMode, toggle }}>
      {children}
    </AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppThemeContextValue {
  const context = useContext(AppThemeContext);

  if (!context) {
    throw new Error("useAppTheme must be used inside an AppThemeProvider");
  }

  return context;
}

/** Accessible Sáng/Tối switch shown in the Merchant and Super Admin headers. */
export function AppThemeToggle({ className }: { className?: string }) {
  const { mode, toggle } = useAppTheme();
  const isDark = mode === "dark";
  const label = isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối";

  return (
    <button
      type="button"
      onClick={toggle}
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      className={cn(
        "relative flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-card-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 [html:has(.admin-shell)_&]:focus-visible:ring-[var(--app-focus)]",
        className,
      )}
    >
      {isDark ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
    </button>
  );
}
