import { z } from "zod";

/**
 * Client-side structural validation for the Puck draft payload sent to
 * `PUT /admin/site-pages/{slug}/draft` and gated again before publish.
 *
 * The deterministic parts of Laravel `SaveSitePageDraftRequest` and
 * `SitePageService::validatePayload` are expressed declaratively with Zod:
 * the root/content/zones envelope, block type allowlist, props/readOnly shape,
 * grid slots and spans. A small tree walk remains only for constraints that
 * span the whole tree (total block count, nesting, link format, depth, size).
 *
 * It deliberately does NOT check server-only concerns (media existence/types,
 * tenant rules, WCAG contrast) and never rewrites the serialized draft, so an
 * invalid draft stays in the editor while the backend stays the source of truth.
 */

export const PRODUCT_BLOCK_TYPES = [
  "ProductGallery",
  "ProductHeading",
  "ProductPrice",
  "ProductVariants",
  "ProductPurchase",
  "ProductDescription",
  "ProductSpecs",
  "ProductReviews",
  "ProductRelated",
  "CollectionListing",
] as const;

export const EXTRA_CONTENT_BLOCK_TYPES = [
  "StorySection",
  "TeamSection",
  "ContactSection",
  "PolicySection",
  "TimelineSection",
  "StatsSection",
  "TestimonialsSection",
  "FaqCategories",
] as const;

export const SITE_PAGE_COMPONENT_TYPES = [
  "HeroSection",
  "RichTextSection",
  "ImageSection",
  "ProductGrid",
  "CategoryGrid",
  "BenefitsSection",
  "GridSection",
  "ProductSearch",
  "FaqSection",
  "ImageGallery",
  "PromoBanner",
  "IconCard",
  "CampaignBanner",
  ...PRODUCT_BLOCK_TYPES,
  ...EXTRA_CONTENT_BLOCK_TYPES,
] as const;

export const PRODUCT_SPECS_MODES = ["grouped", "tabs", "accordion", "highlights"] as const;

export const SITE_PAGE_GRID_PRESETS = [
  "one",
  "halves",
  "third-left",
  "third-right",
  "thirds",
  "quarters",
] as const;

export const SITE_PAGE_GRID_SLOT_NAMES = ["column1", "column2", "column3", "column4"] as const;

export const SITE_PAGE_MAX_BLOCKS = 100;
export const SITE_PAGE_MAX_PAYLOAD_BYTES = 1_048_576;
export const SITE_PAGE_MAX_DEPTH = 12;
export const SITE_PAGE_MAX_ID_LENGTH = 120;

/** Reusable HEX input rule shared with the storefront palette field. */
export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, { error: "Mã màu phải có dạng #RRGGBB." });

export const isHexColorValue = (value: unknown): boolean =>
  typeof value === "string" && hexColorSchema.safeParse(value).success;

export type SitePageIssue = {
  path: (string | number)[];
  message: string;
};

export type SitePageValidation = {
  valid: boolean;
  issues: SitePageIssue[];
};

const HREF_PATTERN = /^(\/|https?:\/\/)/i;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Component props are arbitrary, but must be an object like on the server. */
const blockPropsSchema = z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())], {
  error: "Block thiếu props hợp lệ.",
});

const readOnlySchema = z.union(
  [z.boolean(), z.record(z.string(), z.unknown()), z.array(z.unknown())],
  { error: "Trường readOnly phải là object hoặc boolean." },
);

const allowedComponentTypes = new Set<string>(SITE_PAGE_COMPONENT_TYPES);

const componentTypeSchema = z
  .string({ error: "Block không hợp lệ." })
  .superRefine((value, ctx) => {
    if (!allowedComponentTypes.has(value)) {
      ctx.addIssue({
        code: "custom",
        message: `Block không được phép: ${value}`,
      });
    }
  });

const idSchema = z
  .string({ error: "Mã block phải là chuỗi." })
  .max(SITE_PAGE_MAX_ID_LENGTH, `Mã block tối đa ${SITE_PAGE_MAX_ID_LENGTH} ký tự.`);

const spanValueMessage = "Độ rộng cột phải là số nguyên từ 1 đến 12.";
const spanValueSchema = z
  .number({ error: spanValueMessage })
  .int({ error: spanValueMessage })
  .min(1, { error: spanValueMessage })
  .max(12, { error: spanValueMessage });

const spanBreakpointsSchema = z.strictObject(
  {
    mobile: spanValueSchema.optional(),
    tablet: spanValueSchema.optional(),
    desktop: spanValueSchema.optional(),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys" ? "GridSection spans không hợp lệ." : undefined,
  },
);

const gridSpansSchema = z.partialRecord(
  z.enum(SITE_PAGE_GRID_SLOT_NAMES),
  spanBreakpointsSchema,
  { error: "GridSection spans không hợp lệ." },
);

const gridColumnSchema = z.array(z.lazy(() => sitePageBlockSchema), {
  error: "Cột của GridSection phải là mảng block.",
});

const gridPropsSchema = z.looseObject({
  preset: z
    .enum(SITE_PAGE_GRID_PRESETS, { error: "GridSection có preset không hợp lệ." })
    .nullish(),
  spans: gridSpansSchema.nullish(),
  column1: gridColumnSchema.optional(),
  column2: gridColumnSchema.optional(),
  column3: gridColumnSchema.optional(),
  column4: gridColumnSchema.optional(),
});

type BlockShape = {
  type: string;
  props?: unknown;
};

/**
 * One block schema. `props` is validated by the matching declarative schema
 * once the type is known: grid slots recurse through {@link sitePageBlockSchema}
 * while every other component keeps an arbitrary (object/array) props map.
 */
export const sitePageBlockSchema: z.ZodType<BlockShape> = z
  .strictObject(
    {
      type: componentTypeSchema,
      // Optional here so a missing `props` reports the same Vietnamese message
      // as a non-object one; the server requires it to be present.
      props: z.unknown().optional(),
      id: idSchema.optional(),
      readOnly: readOnlySchema.optional(),
    },
    { error: "Block không hợp lệ." },
  )
  .superRefine((block, ctx) => {
    const schema =
      block.type === "GridSection" && block.props !== undefined ? gridPropsSchema : blockPropsSchema;
    const result = schema.safeParse(block.props);

    if (!result.success) {
      for (const issue of result.error.issues) {
        ctx.addIssue({
          code: "custom",
          path: ["props", ...issue.path],
          message: issue.message,
        });
      }
    }

    if (block.type === "ProductSpecs" && isPlainObject(block.props)) {
      const props = block.props as Record<string, unknown>;

      if (props.mode !== undefined && props.mode !== null) {
        const validMode =
          typeof props.mode === "string" &&
          (PRODUCT_SPECS_MODES as readonly string[]).includes(props.mode);
        if (!validMode) {
          ctx.addIssue({
            code: "custom",
            path: ["props", "mode"],
            message: "Chế độ thông số không hợp lệ.",
          });
        }
      }

      if (props.rows !== undefined && props.rows !== null && !Array.isArray(props.rows)) {
        ctx.addIssue({
          code: "custom",
          path: ["props", "rows"],
          message: "Danh sách thông số phải là mảng.",
        });
      }
    }
  });

const PLACEMENTS = ["above-header", "below-header", "category", "footer", "sticky", "popup"] as const;

const storefrontBannerSchema = z.strictObject(
  {
    id: z.string({ error: "Banner cửa hàng cần id." }).min(1, "Banner cửa hàng cần id."),
    placement: z.enum(PLACEMENTS, {
      error: "Vị trí banner cửa hàng không hợp lệ.",
    }),
    categorySlug: z.string().min(1).nullish(),
    delay: z.number().int().min(0).max(60).nullish(),
    content: z.record(z.string(), z.unknown()).nullish(),
  },
  { error: "Banner cửa hàng không hợp lệ." },
);

const rootPropsSchema = z.record(z.string(), z.unknown()).superRefine((value, ctx) => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return;
  }

  const props = value as Record<string, unknown>;

  if (props.storefrontBanners !== undefined && props.storefrontBanners !== null) {
    if (!Array.isArray(props.storefrontBanners)) {
      ctx.addIssue({
        code: "custom",
        path: ["storefrontBanners"],
        message: "Banner cửa hàng phải là mảng.",
      });
    } else if (props.storefrontBanners.length > 20) {
      ctx.addIssue({
        code: "custom",
        path: ["storefrontBanners"],
        message: "Tối đa 20 banner cửa hàng.",
      });
    } else {
      const ids = new Set<string>();
      props.storefrontBanners.forEach((banner, index) => {
        const result = storefrontBannerSchema.safeParse(banner);
        if (!result.success) {
          result.error.issues.forEach((issue) => {
            ctx.addIssue({
              code: "custom",
              path: ["storefrontBanners", index, ...issue.path],
              message: issue.message,
            });
          });
        } else {
          const parsed = result.data;
          if (ids.has(parsed.id)) {
            ctx.addIssue({
              code: "custom",
              path: ["storefrontBanners", index, "id"],
              message: `Banner id '${parsed.id}' bị trùng.`,
            });
          } else {
            ids.add(parsed.id);
          }
        }
      });
    }
  }
});

const rootSchema = z.strictObject(
  {
    props: rootPropsSchema.optional(),
    readOnly: readOnlySchema.optional(),
  },
  {
    error: (issue) => {
      if (issue.code === "unrecognized_keys") {
        return "Root chỉ được chứa props và readOnly.";
      }
      return issue.code === "invalid_type" ? "Nội dung trang phải có root." : undefined;
    },
  },
);

export const sitePageDraftDataSchema = z.strictObject(
  {
    content: z.array(sitePageBlockSchema, { error: "Nội dung trang phải có mảng content." }),
    root: rootSchema,
    zones: z
      .record(z.string(), z.array(sitePageBlockSchema, { error: "Zone không hợp lệ." }), {
        error: "Zones phải là một object.",
      })
      .optional(),
  },
  {
    error: (issue) => {
      if (issue.code === "unrecognized_keys") {
        return "Dữ liệu trang chỉ được chứa content, root hoặc zones.";
      }
      return issue.code === "invalid_type" ? "Nội dung trang phải có mảng content." : undefined;
    },
  },
);

type IssueSink = (path: (string | number)[], message: string) => void;

const depthOf = (value: unknown): number => {
  if (typeof value !== "object" || value === null) {
    return 1;
  }

  const items = Array.isArray(value) ? value : Object.values(value);
  let max = 0;

  for (const item of items) {
    max = Math.max(max, depthOf(item));
  }

  return max + 1;
};

const payloadBytes = (value: unknown): number | null => {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    return null;
  }
};

const collectLinkIssues = (value: unknown, path: (string | number)[], push: IssueSink): void => {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectLinkIssues(item, [...path, index], push));
    return;
  }

  if (!isPlainObject(value)) {
    return;
  }

  for (const [key, item] of Object.entries(value)) {
    if (
      key.toLowerCase().endsWith("href") &&
      typeof item === "string" &&
      item !== "" &&
      !HREF_PATTERN.test(item)
    ) {
      push([...path, key], "Liên kết chỉ được là đường dẫn nội bộ hoặc http/https.");
    }

    if (typeof item === "object" && item !== null) {
      collectLinkIssues(item, [...path, key], push);
    }
  }
};

type GridEntry = { type?: string; props?: unknown };

/**
 * Cross-tree checks only: one shared block counter, grid nesting, link format,
 * depth and payload size. Per-node primitives are handled by the schemas above.
 */
const collectCrossTreeIssues = (data: Record<string, unknown>): SitePageIssue[] => {
  const issues: SitePageIssue[] = [];
  const push: IssueSink = (path, message) => issues.push({ path, message });
  const state = { count: 0 };

  const walk = (blocks: unknown[], basePath: (string | number)[], insideGrid: boolean) => {
    blocks.forEach((entry, index) => {
      if (!isPlainObject(entry)) {
        return;
      }

      const path = [...basePath, index];
      const block = entry as GridEntry;

      if (state.count >= SITE_PAGE_MAX_BLOCKS) {
        push(path, "Trang có quá nhiều block.");
        return;
      }

      state.count += 1;

      if (block.type !== "GridSection" || !isPlainObject(block.props)) {
        return;
      }

      if (insideGrid) {
        push([...path, "type"], "GridSection không được lồng trong GridSection.");
      }

      for (const slot of SITE_PAGE_GRID_SLOT_NAMES) {
        const children = block.props[slot];
        if (Array.isArray(children)) {
          walk(children, [...path, "props", slot], true);
        }
      }
    });
  };

  if (Array.isArray(data.content)) {
    walk(data.content, ["content"], false);
  }

  if (isPlainObject(data.zones)) {
    for (const [zone, blocks] of Object.entries(data.zones)) {
      if (Array.isArray(blocks)) {
        walk(blocks, ["zones", zone], false);
      }
    }
  }

  if (depthOf(data) > SITE_PAGE_MAX_DEPTH) {
    push([], "Nội dung trang lồng quá sâu.");
  }

  const bytes = payloadBytes(data);

  if (bytes !== null && bytes > SITE_PAGE_MAX_PAYLOAD_BYTES) {
    push([], "Nội dung trang vượt quá giới hạn kích thước.");
  }

  collectLinkIssues(data, [], push);

  return issues;
};

export function collectSitePageIssues(data: unknown): SitePageIssue[] {
  const parsed = sitePageDraftDataSchema.safeParse(data);

  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ({
      path: issue.path as (string | number)[],
      message: issue.message,
    }));
  }

  return collectCrossTreeIssues(parsed.data as Record<string, unknown>);
}

export const validateSitePageDraftData = (data: unknown): SitePageValidation => {
  const issues = collectSitePageIssues(data);
  return { valid: issues.length === 0, issues };
};

export const isSitePageDraftDataValid = (data: unknown): boolean =>
  validateSitePageDraftData(data).valid;

const locationLabels: Record<string, string> = {
  content: "Nội dung",
  root: "Trang",
  zones: "Vùng",
  props: "Thuộc tính",
  type: "Loại block",
  id: "Mã block",
  readOnly: "Chỉ đọc",
  preset: "Bố cục",
  spans: "Độ rộng cột",
  column1: "Cột 1",
  column2: "Cột 2",
  column3: "Cột 3",
  column4: "Cột 4",
  mobile: "Mobile",
  tablet: "Tablet",
  desktop: "Desktop",
  mode: "Chế độ hiển thị",
  rows: "Danh sách thông số",
};

/** Human-readable Vietnamese location, e.g. `Nội dung › #1 › Thuộc tính › title`. */
export const formatSitePageIssueLocation = (path: (string | number)[]): string => {
  if (path.length === 0) {
    return "Trang";
  }

  return path
    .map((segment) =>
      typeof segment === "number" ? `#${segment + 1}` : (locationLabels[segment] ?? segment),
    )
    .join(" › ");
};
