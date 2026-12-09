"use client";

import { createContext, useContext } from "react";
import type { StorefrontTheme } from "@/lib/storefront-theme";
import type { StorefrontBanner } from "@/page-builder/types";

export type StorefrontThemeContext = {
  theme: StorefrontTheme | null;
  banners: StorefrontBanner[];
};

const Context = createContext<StorefrontThemeContext>({
  theme: null,
  banners: [],
});

export function StorefrontThemeProvider({
  theme,
  banners,
  children,
}: StorefrontThemeContext & { children: React.ReactNode }) {
  return <Context.Provider value={{ theme, banners }}>{children}</Context.Provider>;
}

export const useStorefrontTheme = () => useContext(Context);
