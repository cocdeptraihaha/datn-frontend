export const SETTINGS_KEY_SUPPORT_EMAIL = "platform.support_email";
export const SETTINGS_KEY_MAINTENANCE = "platform.maintenance";
export const MAINTENANCE_SCOPES = [
  { value: "storefront", label: "Storefront (khách)" },
  { value: "merchant_admin", label: "Merchant Admin" },
] as const;

export type SettingEntry = {
  value?: unknown;
  has_value?: boolean;
  is_secret?: boolean;
  type?: string | null;
};

export type MaintenanceValue = {
  enabled?: boolean;
  scopes?: string[];
  message?: string;
};

export type SettingsPayload = {
  settings?: Record<string, SettingEntry> | null;
  maintenance?: MaintenanceValue | null;
};

export type SettingsHistory = {
  id: string | number;
  key?: string | null;
  old_value?: unknown;
  new_value?: unknown;
  is_secret?: boolean;
  actor_id?: string | number | null;
  actor_name?: string | null;
  reason?: string | null;
  created_at?: string | null;
};

export type SettingsFormState = {
  supportEmail: string;
  maintenanceEnabled: boolean;
  maintenanceScopes: string[];
  maintenanceMessage: string;
  reason: string;
};

export const settingValueText = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
};

export const settingsToForm = (payload: SettingsPayload): SettingsFormState => {
  const settings = payload.settings ?? {};
  const maintenanceValue =
    (settings[SETTINGS_KEY_MAINTENANCE]?.value as MaintenanceValue | undefined) ??
    payload.maintenance ??
    {};
  return {
    supportEmail: settingValueText(settings[SETTINGS_KEY_SUPPORT_EMAIL]?.value),
    maintenanceEnabled: Boolean(maintenanceValue.enabled),
    maintenanceScopes: Array.isArray(maintenanceValue.scopes) && maintenanceValue.scopes.length > 0
      ? maintenanceValue.scopes
      : ["storefront", "merchant_admin"],
    maintenanceMessage: maintenanceValue.message || "Hệ thống đang bảo trì.",
    reason: "",
  };
};

export const settingsDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

export function settingLabel(key?: string | null): string {
  if (key === SETTINGS_KEY_SUPPORT_EMAIL) {
    return "Email hỗ trợ";
  }

  if (key === SETTINGS_KEY_MAINTENANCE) {
    return "Chế độ bảo trì";
  }

  return "—";
}

export function historyValue(
  key: string | null | undefined,
  value: unknown,
): string {
  if (key === SETTINGS_KEY_SUPPORT_EMAIL) {
    if (typeof value !== "string") {
      return "—";
    }

    return value.trim().length > 0 ? value : "—";
  }

  if (key === SETTINGS_KEY_MAINTENANCE) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return "—";
    }

    const maintenance = value as MaintenanceValue;
    const parts: string[] = [];

    if (typeof maintenance.enabled === "boolean") {
      parts.push(maintenance.enabled ? "Bật" : "Tắt");
    }

    if (Array.isArray(maintenance.scopes)) {
      for (const scope of maintenance.scopes) {
        if (scope === "storefront") {
          parts.push("Cửa hàng trực tuyến");
        } else if (scope === "merchant_admin") {
          parts.push("Trang quản trị cửa hàng");
        }
      }
    }

    if (typeof maintenance.message === "string") {
      const message = maintenance.message.trim();
      if (message.length > 0) {
        parts.push(message);
      }
    }

    return parts.length > 0 ? parts.join(" · ") : "—";
  }

  return "—";
}
