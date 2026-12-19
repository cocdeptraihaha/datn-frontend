import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_THEME_STORAGE_KEY, resolveAppTheme } from "@/components/ui/app-theme";

const mockSystemPreference = (dark: boolean) => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: dark,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
};

describe("resolveAppTheme", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.removeAttribute("data-app-theme");
  });

  it("follows the operating system when no preference is stored", () => {
    mockSystemPreference(true);
    expect(resolveAppTheme()).toBe("dark");

    mockSystemPreference(false);
    expect(resolveAppTheme()).toBe("light");
  });

  it("prefers the stored choice over the system setting", () => {
    mockSystemPreference(true);
    window.localStorage.setItem(APP_THEME_STORAGE_KEY, "light");
    expect(resolveAppTheme()).toBe("light");

    mockSystemPreference(false);
    window.localStorage.setItem(APP_THEME_STORAGE_KEY, "dark");
    expect(resolveAppTheme()).toBe("dark");
  });

  it("ignores unknown stored values and falls back to the system", () => {
    mockSystemPreference(true);
    window.localStorage.setItem(APP_THEME_STORAGE_KEY, "sepia");
    expect(resolveAppTheme()).toBe("dark");
  });
});
