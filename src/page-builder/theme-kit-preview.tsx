import type { CSSProperties, ReactNode } from "react";
import { FolderTree, Plus, Search } from "lucide-react";
import { getStorefrontThemeStyle } from "@/page-builder/theme";
import { buildThemeKitHome, normalizeStoreName, type StoreThemeKit } from "@/page-builder/theme-kits";

type MiniBlock = {
  type: string;
  props?: Record<string, unknown>;
};

const readText = (props: Record<string, unknown>, key: string, fallback = ""): string =>
  typeof props[key] === "string" ? (props[key] as string) : fallback;

const readBlocks = (props: Record<string, unknown>, key: string): MiniBlock[] => {
  const value = props[key];
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (item): item is MiniBlock =>
      Boolean(item) && typeof item === "object" && "type" in (item as Record<string, unknown>),
  );
};

const gridClassForPreset = (preset: string): string => {
  if (preset === "one") return "grid-cols-1";
  if (preset === "thirds") return "grid-cols-3";
  if (preset === "quarters") return "grid-cols-4";
  if (preset === "third-left") return "grid-cols-[1fr_2fr]";
  if (preset === "third-right") return "grid-cols-[2fr_1fr]";
  return "grid-cols-2";
};

const slotsForPreset = (preset: string): string[] => {
  if (preset === "one") return ["column1"];
  if (preset === "thirds") return ["column1", "column2", "column3"];
  if (preset === "quarters") return ["column1", "column2", "column3", "column4"];
  return ["column1", "column2"];
};

function renderMiniBlocks(blocks: MiniBlock[], depth = 0): ReactNode {
  return blocks.map((block, index) => {
    const key = `${readText(block.props ?? {}, "id", block.type)}-${index}`;
    const props = block.props ?? {};

    switch (block.type) {
      case "HeroSection": {
        const eyebrow = readText(props, "eyebrow");
        const title = readText(props, "title");
        const description = readText(props, "description");
        const buttonLabel = readText(props, "buttonLabel");
        return (
          <div
            key={key}
            className="rounded-xl border border-tenant-foreground/10 bg-tenant-surface p-3 shadow-sm shadow-tenant-foreground/5"
          >
            {eyebrow ? (
              <span className="inline-block max-w-full truncate rounded-full bg-tenant-accent px-1.5 py-0.5 text-[7px] font-semibold text-tenant-accent-foreground">
                {eyebrow}
              </span>
            ) : null}
            {title ? (
              <p className="mt-1.5 line-clamp-2 break-words text-[12px] font-black leading-tight text-tenant-foreground">
                {title}
              </p>
            ) : null}
            {description ? (
              <p className="mt-1 line-clamp-2 break-words text-[8px] leading-snug text-tenant-foreground/70">
                {description}
              </p>
            ) : null}
            {buttonLabel ? (
              <span className="mt-2 inline-flex rounded-full bg-tenant-primary px-2 py-0.5 text-[7px] font-semibold text-tenant-primary-foreground">
                {buttonLabel}
              </span>
            ) : null}
          </div>
        );
      }
      case "CategoryGrid": {
        const title = readText(props, "title");
        return (
          <div
            key={key}
            className="rounded-xl border border-tenant-foreground/10 bg-tenant-surface p-2.5"
          >
            {title ? (
              <p className="truncate text-[8px] font-bold text-tenant-foreground">{title}</p>
            ) : null}
            <div className="mt-1.5 flex gap-2 overflow-hidden">
              {Array.from({ length: 4 }).map((_, itemIndex) => (
                <span
                  key={itemIndex}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-tenant-background text-tenant-primary ring-1 ring-tenant-foreground/10"
                >
                  <FolderTree className="h-2.5 w-2.5" aria-hidden />
                </span>
              ))}
            </div>
          </div>
        );
      }
      case "ProductGrid": {
        const title = readText(props, "title");
        return (
          <div key={key} className="space-y-1.5">
            {title ? (
              <p className="truncate text-[8px] font-bold text-tenant-foreground">{title}</p>
            ) : null}
            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: 3 }).map((_, itemIndex) => (
                <div
                  key={itemIndex}
                  className="rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-1.5"
                >
                  <div className="aspect-square w-full rounded bg-tenant-background" />
                  <div className="mt-1 h-1.5 w-3/4 rounded-full bg-tenant-foreground/15" />
                  <div className="mt-1 h-1.5 w-1/2 rounded-full bg-tenant-foreground/10" />
                </div>
              ))}
            </div>
          </div>
        );
      }
      case "RichTextSection": {
        const title = readText(props, "title");
        const content = readText(props, "content");
        return (
          <div
            key={key}
            className="rounded-xl border border-tenant-foreground/10 bg-tenant-surface p-2.5"
          >
            {title ? (
              <p className="line-clamp-1 break-words text-[8px] font-bold text-tenant-foreground">
                {title}
              </p>
            ) : null}
            {content ? (
              <p className="mt-1 line-clamp-3 break-words text-[7px] leading-snug text-tenant-foreground/65">
                {content}
              </p>
            ) : null}
          </div>
        );
      }
      case "BenefitsSection": {
        const title = readText(props, "title");
        const items = Array.isArray(props.items)
          ? (props.items as Array<Record<string, unknown>>).slice(0, 3)
          : [];
        return (
          <div key={key} className="space-y-1.5">
            {title ? (
              <p className="truncate text-[8px] font-bold text-tenant-foreground">{title}</p>
            ) : null}
            <div className="grid grid-cols-3 gap-1.5">
              {items.map((item, itemIndex) => (
                <div
                  key={itemIndex}
                  className="rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-1.5"
                >
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded bg-tenant-primary text-[6px] font-black text-tenant-primary-foreground">
                    +
                  </span>
                  <p className="mt-1 line-clamp-2 break-words text-[6.5px] font-semibold leading-tight text-tenant-foreground">
                    {readText(item, "title")}
                  </p>
                </div>
              ))}
            </div>
          </div>
        );
      }
      case "ProductSearch": {
        const title = readText(props, "title");
        const placeholder = readText(props, "placeholder");
        return (
          <div
            key={key}
            className="rounded-xl border border-tenant-foreground/10 bg-tenant-surface p-2.5"
          >
            {title ? (
              <p className="truncate text-[8px] font-bold text-tenant-foreground">{title}</p>
            ) : null}
            <div className="mt-1 flex items-center gap-1 rounded-full bg-tenant-background px-2 py-1 text-[7px] text-tenant-foreground/60">
              <Search className="h-2.5 w-2.5 shrink-0" aria-hidden />
              <span className="truncate">{placeholder}</span>
            </div>
          </div>
        );
      }
      case "FaqSection": {
        const title = readText(props, "title");
        const items = Array.isArray(props.items)
          ? (props.items as Array<Record<string, unknown>>).slice(0, 2)
          : [];
        return (
          <div
            key={key}
            className="rounded-xl border border-tenant-foreground/10 bg-tenant-surface p-2.5"
          >
            {title ? (
              <p className="truncate text-[8px] font-bold text-tenant-foreground">{title}</p>
            ) : null}
            <div className="mt-1.5 space-y-1">
              {items.map((item, itemIndex) => (
                <div
                  key={itemIndex}
                  className="flex items-center justify-between gap-1 rounded-md bg-tenant-background/70 px-1.5 py-1"
                >
                  <span className="line-clamp-1 break-words text-[6.5px] text-tenant-foreground/75">
                    {readText(item, "question")}
                  </span>
                  <Plus className="h-2 w-2 shrink-0 text-tenant-foreground/50" aria-hidden />
                </div>
              ))}
            </div>
          </div>
        );
      }
      case "GridSection": {
        const preset = readText(props, "preset", "halves");
        const slots = slotsForPreset(preset);
        const columns = slots.map((slot) => readBlocks(props, slot));
        return (
          <div
            key={key}
            className={`grid min-w-0 items-start gap-1.5 ${gridClassForPreset(preset)}`}
          >
            {columns.map((column, columnIndex) => (
              <div key={columnIndex} className="min-w-0 space-y-1.5">
                {renderMiniBlocks(column, depth + 1)}
              </div>
            ))}
          </div>
        );
      }
      default:
        return null;
    }
  });
}

export type ThemeKitPreviewProps = {
  kit: StoreThemeKit;
  storeName?: string | null;
  storeUrl?: string | null;
  className?: string;
};

export default function ThemeKitPreview({
  kit,
  storeName,
  storeUrl,
  className = "",
}: ThemeKitPreviewProps) {
  const displayName = normalizeStoreName(storeName);
  const home = buildThemeKitHome(kit, { storeName: displayName }) as unknown as {
    content?: MiniBlock[];
  };
  const content = Array.isArray(home.content) ? home.content : [];
  const themeStyle = getStorefrontThemeStyle(kit.palette) as CSSProperties | undefined;
  const displayUrl = storeUrl
    ? storeUrl.replace(/^https?:\/\//, "")
    : `${displayName.toLowerCase().replace(/\s+/g, "-")}`;
  const initial = displayName.trim().charAt(0).toUpperCase() || "S";

  return (
    <div
      role="img"
      aria-label={`Xem trước giao diện ${kit.name} cho ${displayName}`}
      style={themeStyle}
      className={`overflow-hidden rounded-2xl border border-ml-hairline bg-ml-canvas shadow-[0_12px_32px_-24px_rgba(15,23,42,0.35)] ${className}`}
    >
      <div aria-hidden="true">
        <div className="flex items-center gap-2 border-b border-ml-hairline bg-ml-surface px-3 py-2">
          <span className="flex gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-ml-muted" />
            <span className="h-1.5 w-1.5 rounded-full bg-ml-muted" />
            <span className="h-1.5 w-1.5 rounded-full bg-ml-muted" />
          </span>
          <span className="min-w-0 flex-1 truncate rounded-full bg-ml-canvas px-2 py-0.5 text-[9px] text-ml-slate">
            {displayUrl}
          </span>
        </div>

        <div className="bg-tenant-background px-3 pb-4 pt-3 text-tenant-foreground">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-tenant-primary text-[8px] font-black text-tenant-primary-foreground">
                {initial}
              </span>
              <span className="truncate text-[10px] font-bold">{displayName}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="h-1.5 w-7 rounded-full bg-tenant-foreground/15" />
              <span className="h-1.5 w-5 rounded-full bg-tenant-foreground/14" />
              <span className="h-4 w-4 rounded-full border border-tenant-foreground/10 bg-tenant-surface" />
            </div>
          </div>

          <div className="mt-2.5 space-y-2.5">{renderMiniBlocks(content)}</div>
        </div>
      </div>
    </div>
  );
}
