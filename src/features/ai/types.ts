import {
  AI_CHANNEL_KEYS,
  AI_LAYOUT_KEYS,
  AI_TOPIC_KEYS,
  type AiPlanFeatures,
} from "@/lib/aiAssistant";

export { AI_CHANNEL_KEYS, AI_LAYOUT_KEYS, AI_TOPIC_KEYS };

export const AI_CORE_SETTING_KEYS = [
  ...AI_CHANNEL_KEYS,
  ...AI_TOPIC_KEYS,
] as const;

export type AiChannelKey = (typeof AI_CHANNEL_KEYS)[number];
export type AiLayoutKey = (typeof AI_LAYOUT_KEYS)[number];
export type AiTopicKey = (typeof AI_TOPIC_KEYS)[number];
export type AiCoreSettingKey = (typeof AI_CORE_SETTING_KEYS)[number];
export type AiSettingKey = AiCoreSettingKey | AiLayoutKey;

/**
 * The 9 core switches from the shared contract are always present. The four
 * optional layout switches are included only when the backend exposes them,
 * so both payload shapes round-trip without sending unknown keys.
 */
export type AiSettings = Record<AiCoreSettingKey, boolean> &
  Partial<Record<AiLayoutKey, boolean>>;

export type AiSettingsResponse = {
  owner: boolean;
  configured: boolean;
  settings: AiSettings;
  capabilities: string[];
  plan_features?: AiPlanFeatures;
};

export type AiChatKind = "answer" | "refusal" | "empty";

export type AiReportContextTopic = "orders" | "revenue" | "open_orders";
export type AiReportContextPeriod =
  | "today"
  | "week"
  | "month"
  | `${number}d`
  | `age:${number}h`
  | `day:${string}`
  | `month:${string}`
  | `quarter:${string}`
  | `year:${string}`
  | `range:${string}`;

export type AiReportContext = {
  topic: AiReportContextTopic;
  period: AiReportContextPeriod;
  as_of: number;
};

export type AiChatProduct = {
  id: number;
  slug: string;
  name: string;
  price: number;
  image_url: string | null;
};

export type AiChatResponse = {
  kind: AiChatKind;
  answer: string;
  products: AiChatProduct[];
  topic: string | null;
  report_context?: AiReportContext;
  /** Opaque, short-lived storefront result receipt; never rendered. */
  context_token?: string | null;
};

export type AiChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  kind?: AiChatKind;
  products?: AiChatProduct[];
  topic?: string | null;
};

export type AiOverviewItem = {
  key: string;
  label: string;
  value: string;
  detail: string;
};

export type AiOverview = {
  generated_at: string;
  period_label: string;
  items: AiOverviewItem[];
};
