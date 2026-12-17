"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

export type CollectionLayoutContextValue = {
  collectionSlug: string;
  isAdminPreview: boolean;
};

const defaultContext: CollectionLayoutContextValue = {
  collectionSlug: "all",
  isAdminPreview: false,
};

const CollectionLayoutContext = createContext<CollectionLayoutContextValue>(defaultContext);

export function CollectionLayoutProvider({
  collectionSlug,
  isAdminPreview = false,
  children,
}: {
  collectionSlug?: string;
  isAdminPreview?: boolean;
  children: ReactNode;
}) {
  const value = useMemo<CollectionLayoutContextValue>(
    () => ({
      collectionSlug: collectionSlug?.trim() || "all",
      isAdminPreview,
    }),
    [collectionSlug, isAdminPreview],
  );

  return (
    <CollectionLayoutContext.Provider value={value}>{children}</CollectionLayoutContext.Provider>
  );
}

export const useCollectionLayoutContext = (): CollectionLayoutContextValue =>
  useContext(CollectionLayoutContext);
