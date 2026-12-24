"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { usePuck, type Config, type Data, type Plugin } from "@puckeditor/core";
import AiLayoutPanel from "@/page-builder/editor/AiLayoutPanel";
import type { AiLayoutPage } from "@/page-builder/editor/ai-layout-model";
import type { SitePageData } from "@/page-builder/types";

export const AI_LAYOUT_PLUGIN_NAME = "ai-layout";

export type AiLayoutPluginContextValue = {
  page: AiLayoutPage;
  pageKey: string;
  fallbackData: SitePageData;
  getDraftData: () => SitePageData | null;
  onApplyDraft: (nextData: SitePageData) => void;
  onApplyFallback: (nextData: SitePageData) => void;
};

const AiLayoutPluginContext = createContext<AiLayoutPluginContextValue | null>(null);

export function AiLayoutPluginProvider({
  value,
  children,
}: {
  value: AiLayoutPluginContextValue;
  children: ReactNode;
}) {
  return (
    <AiLayoutPluginContext.Provider value={value}>{children}</AiLayoutPluginContext.Provider>
  );
}

function AiLayoutPluginView() {
  const context = useContext(AiLayoutPluginContext);
  const puck = usePuck();
  const liveData = (puck?.appState?.data as SitePageData | null | undefined) ?? null;

  const getAuthoritativeData = useCallback((): SitePageData | null => {
    if (liveData) {
      return liveData;
    }
    return context?.getDraftData() ?? context?.fallbackData ?? null;
  }, [context, liveData]);

  if (!context) {
    return null;
  }

  const currentData = liveData ?? context.getDraftData() ?? context.fallbackData;

  const handleApplyDraft = (nextData: SitePageData) => {
    const dispatch = puck?.dispatch;
    if (typeof dispatch === "function") {
      context.onApplyDraft(nextData);
      dispatch({
        type: "setData",
        data: nextData as unknown as Data,
        recordHistory: true,
      });
      return;
    }
    context.onApplyFallback(nextData);
  };

  return (
    <AiLayoutPanel
      currentData={currentData}
      getDraftData={getAuthoritativeData}
      onApplyDraft={handleApplyDraft}
      page={context.page}
      pageKey={context.pageKey}
    />
  );
}

/**
 * Sidebar plugin placed after Puck's built-in Blocks and Outline plugins.
 * It does not override or replace either built-in plugin.
 */
export const AI_LAYOUT_PLUGIN: Plugin<Config> = {
  name: AI_LAYOUT_PLUGIN_NAME,
  label: "AI",
  icon: <Sparkles size={16} className="text-[var(--app-primary)]" aria-hidden />,
  render: () => <AiLayoutPluginView />,
};

export const PAGE_EDITOR_PLUGINS: Plugin<Config>[] = [AI_LAYOUT_PLUGIN];
