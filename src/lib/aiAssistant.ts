import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

/**
 * Shared AI assistant contract helpers.
 *
 * `getAiSettings` is the single read path used by the merchant AI pages and
 * by other feature workers (product description, page layout). Mutations stay
 * with the feature that owns them so this module stays a leaf in `lib`.
 */

export const AI_CHANNEL_KEYS = ["storefront", "merchant"] as const;

export const AI_TOPIC_KEYS = [
  "products",
  "inventory",
  "orders",
  "revenue",
  "promotions",
  "descriptions",
  "promotion_ideas",
] as const;

export const AI_LAYOUT_KEYS = [
  "layout_create",
  "layout_reorder",
  "layout_colors",
  "layout_copy",
] as const;

export const AI_CORE_SETTING_KEYS = [...AI_CHANNEL_KEYS, ...AI_TOPIC_KEYS] as const;

export const AI_SETTING_KEYS = [...AI_CORE_SETTING_KEYS, ...AI_LAYOUT_KEYS] as const;

export type AiChannelKey = (typeof AI_CHANNEL_KEYS)[number];
export type AiTopicKey = (typeof AI_TOPIC_KEYS)[number];
export type AiLayoutKey = (typeof AI_LAYOUT_KEYS)[number];
export type AiCoreSettingKey = (typeof AI_CORE_SETTING_KEYS)[number];
export type AiSettingKey = (typeof AI_SETTING_KEYS)[number];

/**
 * The nine core switches are always required. The four layout switches are
 * present when the tenant settings payload exposes them; older payloads that
 * only include the core switches still round-trip without inventing keys.
 */
export type AiSettingsValues = Record<AiCoreSettingKey, boolean> &
  Partial<Record<AiLayoutKey, boolean>>;

export type AiPlanFeatures = { ai_admin: boolean; ai_puck: boolean; ai_storefront: boolean };

export const aiSettingAllowedByPlan = (features: AiPlanFeatures | undefined, key: AiSettingKey): boolean => {
  if (!features) return true; // Legacy response during a staged frontend rollout; API remains authoritative.
  if (key === "merchant") return features.ai_admin || features.ai_puck;
  return key === "storefront" ? features.ai_storefront : key.startsWith("layout_") ? features.ai_puck : features.ai_admin;
};

export type AiSettings = {
  owner: boolean;
  configured: boolean;
  settings: AiSettingsValues;
  capabilities: string[];
  plan_features?: AiPlanFeatures;
};

export const DEFAULT_AI_SETTINGS: Required<AiSettingsValues> = {
  storefront: false,
  merchant: false,
  products: false,
  inventory: false,
  orders: false,
  revenue: false,
  promotions: false,
  descriptions: false,
  promotion_ideas: false,
  layout_create: false,
  layout_reorder: false,
  layout_colors: false,
  layout_copy: false,
};

export class AiMalformedResponseError extends Error {
  constructor(message = "Invalid AI response") {
    super(message);
    this.name = "AiMalformedResponseError";
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const parseAiSettings = (payload: unknown): AiSettings | null => {
  const data = unwrapData<unknown>(payload);
  if (!isRecord(data)) return null;
  if (typeof data.owner !== "boolean" || typeof data.configured !== "boolean") return null;
  if (!isRecord(data.settings)) return null;

  const settings = {} as AiSettingsValues;
  for (const key of AI_CORE_SETTING_KEYS) {
    const value = data.settings[key];
    if (typeof value !== "boolean") return null;
    settings[key] = value;
  }
  for (const key of AI_LAYOUT_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(data.settings, key)) continue;
    const value = data.settings[key];
    if (typeof value !== "boolean") return null;
    settings[key] = value;
  }

  if (
    !Array.isArray(data.capabilities) ||
    !data.capabilities.every((capability): capability is string => typeof capability === "string")
  ) {
    return null;
  }

  const capabilities = Array.from(
    new Set(data.capabilities.map((capability) => capability.trim()).filter(Boolean)),
  );

  const rawPlan = data.plan_features;
  let planFeatures: AiPlanFeatures | undefined;
  if (rawPlan !== undefined) {
    if (!isRecord(rawPlan) || typeof rawPlan.ai_admin !== "boolean" || typeof rawPlan.ai_puck !== "boolean" || typeof rawPlan.ai_storefront !== "boolean") return null;
    planFeatures = { ai_admin: rawPlan.ai_admin, ai_puck: rawPlan.ai_puck, ai_storefront: rawPlan.ai_storefront };
  }
  return {
    owner: data.owner,
    configured: data.configured,
    settings,
    capabilities,
    ...(planFeatures ? { plan_features: planFeatures } : {}),
  };
};

/**
 * Returns the unwrapped `GET /api/admin/ai/settings` payload:
 * `{ owner, configured, settings, capabilities }`.
 */
export async function getAiSettings(tenantId: string): Promise<AiSettings> {
  const response = await api.get("/admin/ai/settings", {
    headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined,
  });
  const parsed = parseAiSettings(response?.data);
  if (!parsed) {
    throw new AiMalformedResponseError("Invalid AI settings response");
  }
  return parsed;
}

const hashOpaque = (value: string): string => {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (code + index), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
};

/**
 * Opaque member/session scope for admin AI query keys and remount keys.
 * Effective settings depend on the selected tenant, membership role,
 * permissions and the signed-in account. The raw access token never appears
 * in keys; only a non-reversible fingerprint identifies the account session.
 */
export const buildAiMemberScope = ({
  role,
  permissions,
  token,
}: {
  role?: string | null;
  permissions?: readonly string[] | null;
  token?: string | null;
}): string => {
  const permissionPart = [...(permissions ?? [])].sort().join("\u001f");
  const rolePart = role ?? "none";
  const permissionFingerprint = hashOpaque(`permissions:${permissionPart}`);
  const sessionFingerprint = token ? hashOpaque(`session:${token}`) : "anonymous";
  return `${rolePart}:${permissionFingerprint}:${sessionFingerprint}`;
};

export const buildAiSettingsPayload = (settings: AiSettingsValues): AiSettingsValues => {
  const payload = {} as AiSettingsValues;
  for (const key of AI_CORE_SETTING_KEYS) {
    payload[key] = settings[key] === true;
  }
  for (const key of AI_LAYOUT_KEYS) {
    if (
      Object.prototype.hasOwnProperty.call(settings, key) &&
      typeof settings[key] === "boolean"
    ) {
      payload[key] = settings[key];
    }
  }
  return payload;
};

/**
 * Models must never surface raw URLs. Plain text stays plain text (React
 * escapes it on render); links are rendered only from server-validated product
 * slugs and the static admin route allowlist.
 */
export const sanitizeAiAnswer = (value: string): string =>
  value
    .replace(/\[([^\]]*)\]\(\s*(?:[a-z][a-z0-9+.-]*:\/\/|www\.)[^)\s]+\s*\)/gi, "$1")
    .replace(/(?:[a-z][a-z0-9+.-]*:\/\/|www\.)[^\s<>"']+/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
