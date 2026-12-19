import type { PuckAction } from "@puckeditor/core";

export type EditorSaveState =
  | "loading"
  | "saved"
  | "dirty"
  | "saving"
  | "error"
  | "conflict"
  | "invalid";

export type EditorPreviewDevice = "desktop" | "tablet" | "mobile";

export type PreviewProductOption = {
  id: number;
  name: string;
  categoryId?: number | null;
};

export type PreviewCategoryOption = {
  id: number;
  name: string;
  slug: string;
};

export type EditorPuckSnapshot = {
  dispatch: ((action: PuckAction) => void) | null;
  back: (() => void) | null;
  forward: (() => void) | null;
  hasPast: boolean;
  hasFuture: boolean;
  leftVisible: boolean;
  rightVisible: boolean;
  itemSelectorKey: string | null;
  data: unknown;
};

export const EMPTY_PUCK_SNAPSHOT: EditorPuckSnapshot = {
  dispatch: null,
  back: null,
  forward: null,
  hasPast: false,
  hasFuture: false,
  leftVisible: false,
  rightVisible: false,
  itemSelectorKey: null,
  data: null,
};

export const samePuckSnapshot = (a: EditorPuckSnapshot, b: EditorPuckSnapshot) =>
  a.dispatch === b.dispatch &&
  a.back === b.back &&
  a.forward === b.forward &&
  a.hasPast === b.hasPast &&
  a.hasFuture === b.hasFuture &&
  a.leftVisible === b.leftVisible &&
  a.rightVisible === b.rightVisible &&
  a.itemSelectorKey === b.itemSelectorKey &&
  a.data === b.data;
