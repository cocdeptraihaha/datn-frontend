import type { ComponentType } from "react";
import { puckConfig } from "@/page-builder/config/puck.config";
import type { SitePageData } from "@/page-builder/types";

/**
 * Public renderer. It uses the same config/components as the editor but does
 * not mount Puck's `<Render>`; Puck passes editor-only callbacks (`puck`) to
 * components, which cannot cross a React Server Component boundary.
 */
export default function SitePageRenderer({ data }: { data: SitePageData }) {
  return (
    <div className="space-y-8">
      {data.content.map((block, index) => {
        const entry = puckConfig.components[block.type as keyof typeof puckConfig.components];

        if (!entry) {
          return null;
        }

        const Component = entry.render as unknown as ComponentType<Record<string, unknown>>;
        const key = String(block.props?.id ?? `${block.type}-${index}`);

        return <Component key={key} {...block.props} />;
      })}
    </div>
  );
}
