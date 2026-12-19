"use client";

import {
  createContext,
  useContext,
  type CSSProperties,
  type ReactNode,
} from "react";

export {
  EDITOR_IFRAME_CONFIG,
  EDITOR_INITIAL_UI,
  EDITOR_VIEWPORTS,
} from "@/page-builder/editor/editor-viewports";

const PreviewThemeContext = createContext<CSSProperties | undefined>(undefined);

export function PreviewThemeProvider({
  style,
  children,
}: {
  style?: CSSProperties;
  children: ReactNode;
}) {
  return <PreviewThemeContext.Provider value={style}>{children}</PreviewThemeContext.Provider>;
}

export function EditorPreviewIframe({ children }: { children: ReactNode }) {
  const style = useContext(PreviewThemeContext);

  return (
    <div
      data-testid="puck-iframe-content"
      className="storefront-layout app-light min-h-full"
      style={style}
    >
      {children}
    </div>
  );
}
