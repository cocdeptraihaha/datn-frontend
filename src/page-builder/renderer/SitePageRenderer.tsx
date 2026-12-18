import type { Config, Data } from "@puckeditor/core";
import { Render } from "@puckeditor/core/rsc";
import { sitePageRenderConfig } from "@/page-builder/config/render.config";
import { validateSitePageDraftData } from "@/page-builder/site-page-schema";
import { getStorefrontThemeStyle, parseStorefrontTheme } from "@/page-builder/theme";
import type { SitePageData } from "@/page-builder/types";

export default function SitePageRenderer({ data }: { data: SitePageData }) {
  const validation = validateSitePageDraftData(data);
  if (!validation.valid) {
    console.error("[site-page-renderer] invalid published layout", validation.issues);
    return null;
  }

  const root = data.root as unknown as { props?: { theme?: unknown } };
  const theme = parseStorefrontTheme(root?.props?.theme);

  return (
    <div className="space-y-8" style={getStorefrontThemeStyle(theme)}>
      <Render
        config={sitePageRenderConfig as unknown as Config}
        data={data as unknown as Data}
      />
    </div>
  );
}