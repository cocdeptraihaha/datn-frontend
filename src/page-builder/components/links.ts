/** Accepts internal paths, hash anchors and absolute http(s) URLs only. */
export const safeHref = (href?: string | null): string | null => {
  if (!href) {
    return null;
  }

  const trimmed = href.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  if (trimmed.startsWith("#")) {
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return null;
};

export const isExternalHref = (href: string): boolean => /^https?:\/\//i.test(href);