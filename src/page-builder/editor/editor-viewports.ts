import type { Viewports } from "@puckeditor/core";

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
