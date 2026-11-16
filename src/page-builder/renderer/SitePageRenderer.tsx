import { Render, type Config, type Data } from "@puckeditor/core";
import { puckConfig } from "@/page-builder/config/puck.config";
import type { SitePageData } from "@/page-builder/types";

export default function SitePageRenderer({ data }: { data: SitePageData }) {
  return (
    <div className="space-y-8">
      <Render config={puckConfig as unknown as Config} data={data as unknown as Data} />
    </div>
  );
}
