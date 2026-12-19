import { act, cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppThemeProvider, APP_THEME_STORAGE_KEY, useAppTheme } from "@/components/ui/app-theme";
import { AppThemeSync } from "@/components/ui/AppThemeSync";

type MediaListener = () => void;

const originalMatchMedia = window.matchMedia;

const installMatchMedia = (initialDark = false) => {
  const dark = initialDark;
  const listeners = new Set<MediaListener>();
  const mediaQuery = {
    get matches() {
      return dark;
    },
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: vi.fn((event: string, listener: MediaListener) => {
      if (event === "change") listeners.add(listener);
    }),
    removeEventListener: vi.fn((event: string, listener: MediaListener) => {
      if (event === "change") listeners.delete(listener);
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  };

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn(() => mediaQuery),
  });

  return { listeners, mediaQuery };
};

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AppThemeProvider>{children}</AppThemeProvider>
);

describe("AppThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    document.documentElement.removeAttribute("data-app-theme");
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
    vi.restoreAllMocks();
  });

  it("reads the stored theme on mount and again after remounting", () => {
    installMatchMedia(false);
    localStorage.setItem(APP_THEME_STORAGE_KEY, "light");

    const first = renderHook(() => useAppTheme(), { wrapper });
    expect(first.result.current.mode).toBe("light");
    expect(document.documentElement.getAttribute("data-app-theme")).toBe("light");
    first.unmount();

    localStorage.setItem(APP_THEME_STORAGE_KEY, "dark");
    const second = renderHook(() => useAppTheme(), { wrapper });
    expect(second.result.current.mode).toBe("dark");
    expect(document.documentElement.getAttribute("data-app-theme")).toBe("dark");
  });

  it("updates on storage events from another tab and persists same-tab changes", () => {
    installMatchMedia(false);
    localStorage.setItem(APP_THEME_STORAGE_KEY, "light");
    const { result } = renderHook(() => useAppTheme(), { wrapper });

    act(() => {
      localStorage.setItem(APP_THEME_STORAGE_KEY, "dark");
      window.dispatchEvent(new Event("storage"));
    });
    expect(result.current.mode).toBe("dark");
    expect(document.documentElement.getAttribute("data-app-theme")).toBe("dark");

    act(() => {
      result.current.toggle();
    });
    expect(result.current.mode).toBe("light");
    expect(localStorage.getItem(APP_THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement.getAttribute("data-app-theme")).toBe("light");
  });

  it("removes its storage and media listeners on unmount", () => {
    const { listeners, mediaQuery } = installMatchMedia(false);
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const { unmount } = renderHook(() => useAppTheme(), { wrapper });

    const subscribed = addSpy.mock.calls.find(([type]) => type === "storage");
    expect(subscribed).toBeTruthy();
    expect(listeners.size).toBe(1);

    unmount();

    expect(removeSpy).toHaveBeenCalledWith("storage", subscribed?.[1]);
    expect(mediaQuery.removeEventListener).toHaveBeenCalledWith("change", expect.any(Function));
    expect(listeners.size).toBe(0);
  });

  it("drops the app theme attribute when AppThemeSync unmounts", () => {
    installMatchMedia(false);
    localStorage.setItem(APP_THEME_STORAGE_KEY, "light");

    const { unmount } = render(<AppThemeSync />);
    expect(document.documentElement.getAttribute("data-app-theme")).toBe("light");

    unmount();
    expect(document.documentElement.getAttribute("data-app-theme")).toBeNull();
  });
});
