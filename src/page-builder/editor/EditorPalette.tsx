"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Palette } from "lucide-react";
import { parseStorefrontTheme, type StorefrontTheme } from "@/page-builder/theme";
import { fetchSitePage, type AdminSitePage } from "@/page-builder/services/site-pages";

const HOME_THEME_HREF = "/admin/online-store/pages/home?panel=theme";

const paletteButtonClass =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--app-border)] px-2 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-45";

const readThemeSource = (data: unknown): unknown => {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return undefined;
  }

  const root = (data as { root?: unknown }).root;
  if (!root || typeof root !== "object" || Array.isArray(root)) {
    return undefined;
  }

  const props = (root as { props?: unknown }).props;
  if (!props || typeof props !== "object" || Array.isArray(props)) {
    return undefined;
  }

  return (props as { theme?: unknown }).theme;
};

const themeFromPage = (page: AdminSitePage | null | undefined): StorefrontTheme | null => {
  if (!page || typeof page !== "object") {
    return null;
  }

  const record = page as AdminSitePage & { published_data?: unknown };
  const published = record.published_data;
  const source =
    published && typeof published === "object" && !Array.isArray(published)
      ? published
      : record.draft_data;

  return parseStorefrontTheme(readThemeSource(source));
};

export function useShopPreviewTheme(slug: string): StorefrontTheme | null {
  const [theme, setTheme] = useState<StorefrontTheme | null>(null);

  useEffect(() => {
    if (slug === "home" || slug === "") {
      return;
    }

    let active = true;

    fetchSitePage("home")
      .then((page) => {
        if (!active) {
          return;
        }
        setTheme(themeFromPage(page));
      })
      .catch((error: unknown) => {
        if (active) {
          setTheme(null);
        }
        console.error("[editor-palette] cannot load shop theme", error);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  return slug === "home" || slug === "" ? null : theme;
}

export type EditorPaletteProps = {
  slug: string;
  onOpenRoot: () => void;
  disabled: boolean;
};

export function EditorPalette({ slug, onOpenRoot, disabled }: EditorPaletteProps) {
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isHome = slug === "home";
  const popoverOpen = open && !isHome && !disabled;

  useEffect(() => {
    if (!popoverOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        (popoverRef.current?.contains(target) || triggerRef.current?.contains(target))
      ) {
        return;
      }
      setOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [popoverOpen]);

  const handleClick = () => {
    if (isHome) {
      onOpenRoot();
      return;
    }
    setOpen((current) => !current);
  };

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Màu sắc"
        title="Màu sắc cửa hàng"
        aria-haspopup={isHome ? undefined : "dialog"}
        aria-expanded={isHome ? undefined : popoverOpen}
        aria-controls={isHome ? undefined : "editor-palette-popover"}
        disabled={disabled}
        onClick={handleClick}
        className={paletteButtonClass}
      >
        <Palette className="h-4 w-4 shrink-0" aria-hidden />
        <span>Màu sắc</span>
      </button>

      {popoverOpen ? (
        <div
          ref={popoverRef}
          id="editor-palette-popover"
          role="dialog"
          aria-label="Màu sắc cửa hàng"
          className="fixed inset-x-2 top-14 z-[70] max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-xl border border-[var(--app-border)] bg-[var(--app-popover)] p-3 text-[var(--app-popover-foreground)] shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1 sm:w-72"
        >
          <p className="text-xs leading-5 text-[var(--app-popover-foreground)]">
            Màu thương hiệu, nền và màu chữ dùng chung toàn cửa hàng, được chỉnh tại trang chủ.
            Mở trang chủ trong tab mới để giữ nguyên bản nháp đang thiết kế. Lưu và xuất bản trang chủ
            để áp dụng màu mới cho cửa hàng.
          </p>
          <Link
            href={HOME_THEME_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex w-full items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            Mở bảng màu tại trang chủ
          </Link>
        </div>
      ) : null}
    </div>
  );
}
