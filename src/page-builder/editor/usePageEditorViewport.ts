"use client";

import { useCallback, useRef, useState } from "react";
import type { PuckAction } from "@puckeditor/core";
import type { EditorPreviewDevice } from "@/page-builder/editor/editor-types";
import {
  VIEWPORT_WIDTH,
  makeViewportAction,
} from "@/page-builder/editor/page-editor-model";

export function usePageEditorViewport() {
  const [device, setDevice] = useState<EditorPreviewDevice>("desktop");
  const dispatchRef = useRef<((action: PuckAction) => void) | null>(null);
  const deviceRef = useRef<EditorPreviewDevice>("desktop");

  const handleViewportReady = useCallback((dispatch: ((action: PuckAction) => void) | null) => {
    dispatchRef.current = dispatch;
    if (dispatch) {
      dispatch(makeViewportAction(VIEWPORT_WIDTH[deviceRef.current]));
    }
  }, []);

  const handleDeviceChange = useCallback((next: EditorPreviewDevice) => {
    deviceRef.current = next;
    setDevice(next);
    dispatchRef.current?.(makeViewportAction(VIEWPORT_WIDTH[next]));
  }, []);

  return {
    device,
    handleViewportReady,
    handleDeviceChange,
  };
}
