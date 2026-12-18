import { z } from "zod";

export const SUBSCRIPTION_STATUSES = [
  "active",
  "trialing",
  "past_due",
  "cancelled",
  "suspended",
] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const subscriptionAssignSchema = z.object({
  planId: z
    .string()
    .superRefine((value, ctx) => {
      if (!value) {
        ctx.addIssue({ code: "custom", message: "Vui lòng chọn gói dịch vụ." });
        return;
      }
      if (!/^[1-9]\d*$/.test(value)) {
        ctx.addIssue({ code: "custom", message: "Gói dịch vụ không hợp lệ." });
      }
    }),
});

export type SubscriptionAssignFormValues = z.infer<typeof subscriptionAssignSchema>;

export const buildSubscriptionAssignPayload = (
  values: SubscriptionAssignFormValues,
) => ({
  plan_id: Number(values.planId),
  status: "active" as const,
});
