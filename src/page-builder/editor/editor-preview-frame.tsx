"use client";

import {
  createContext,
  useContext,
  useEffect,
  type CSSProperties,
  type ReactNode,
} from "react";
import { usePuck, type PuckAction } from "@puckeditor/core";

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

export function ViewportDispatchBridge({
  onReady,
}: {
  onReady: (dispatch: ((action: PuckAction) => void) | null) => void;
}) {
  const { dispatch } = usePuck();

  useEffect(() => {
    onReady(dispatch);
    return () => onReady(null);
  }, [dispatch, onReady]);

  return null;
}
