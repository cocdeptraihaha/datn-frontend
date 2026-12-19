"use client";

import { useCallback, useRef, useState } from "react";
import {
  fetchSitePage,
  publishSitePage,
  saveSitePageDraft,
} from "@/page-builder/services/site-pages";
import { buildThemeKitHome, getThemeKit } from "@/page-builder/theme-kits";
import { sameDraft } from "./createStoreDraft";
import type { CreatedStore, ThemeSetupStatus } from "./types";

export function useThemeSetup() {
  const [themeStatus, setThemeStatus] = useState<ThemeSetupStatus>("idle");
  const [themeError, setThemeError] = useState<string | null>(null);
  const themeSetupRef = useRef(false);

  const runThemeSetup = useCallback(async (created: CreatedStore) => {
    if (!created.tenantId) {
      setThemeStatus("error");
      setThemeError(
        "Cửa hàng đã được tạo nhưng không xác định được mã cửa hàng. Vui lòng mở trang quản trị để tiếp tục.",
      );
      return;
    }
    if (themeSetupRef.current) {
      return;
    }
    const kit = getThemeKit(created.themeKitId);
    if (!kit) {
      return;
    }

    themeSetupRef.current = true;
    setThemeError(null);
    setThemeStatus("saving");
    const options = { tenantId: created.tenantId };

    try {
      const home = await fetchSitePage("home", options);
      const draftTitle = (
        home.draft_data as unknown as { root?: { props?: { title?: unknown } } }
      )?.root?.props?.title;
      const title =
        (typeof home.title === "string" && home.title.trim()) ||
        (typeof draftTitle === "string" && draftTitle.trim()) ||
        "Trang chủ";
      const target = buildThemeKitHome(kit, { storeName: created.storeName, title });

      if (sameDraft(home.draft_data, target)) {
        if (home.has_unpublished_changes === false && home.published_version != null) {
          setThemeStatus("done");
          return;
        }
        setThemeStatus("publishing");
        await publishSitePage("home", home.draft_version, options);
        setThemeStatus("done");
        return;
      }

      const saved = await saveSitePageDraft(
        "home",
        target,
        home.draft_version,
        title,
        options,
      );
      setThemeStatus("publishing");
      await publishSitePage("home", saved.draft_version, options);
      setThemeStatus("done");
    } catch (error) {
      console.error("[create-store] theme setup failed", error);
      setThemeStatus("error");
      setThemeError(
        "Cửa hàng đã được tạo nhưng chưa thiết lập xong giao diện trang chủ. Bạn có thể thử lại mà không cần tạo lại cửa hàng.",
      );
    } finally {
      themeSetupRef.current = false;
    }
  }, []);

  return { themeStatus, themeError, runThemeSetup };
}
