"use client";

import {
  createContext,
  useContext,
  useEffect,
  type CSSProperties,
  type ReactNode,
} from "react";
import { usePuck, type PuckAction, type Viewports } from "@puckeditor/core";

export const EDITOR_VIEWPORTS: Viewports = [
  { width: 390, height: "auto", label: "Điện thoại", icon: "Smartphone" },
  { width: 768, height: "auto", label: "Máy tính bảng", icon: "Tablet" },
  { width: 1280, height: "auto", label: "Máy tính", icon: "Monitor" },
];

export const EDITOR_IFRAME_CONFIG = {
  enabled: true,
  syncHostStyles: true,
};

export const EDITOR_INITIAL_UI = {
  leftSideBarVisible: true,
  rightSideBarVisible: false,
  viewports: {
    current: { width: 1280, height: "auto" as const },
    controlsVisible: false,
    options: EDITOR_VIEWPORTS,
  },
};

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

/** Rendered inside Puck's iframe portal; applies the storefront/light scope only to content. */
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

/** Stable child that exposes Puck's supported dispatch to the external viewport buttons. */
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
