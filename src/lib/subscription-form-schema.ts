import { z } from "zod";

/**
 * Client-side contract for assigning a SaaS plan to a tenant. Mirrors the
 * Laravel `UpdateTenantSubscriptionRequest`:
 * - `plan_id` required and must reference an existing plan (existence is
 *   server-only; the form only requires a non-empty selection);
 * - `status` optional, one of the fixed set below;
 * - `ends_at` optional date.
 *
 * The current assignment UI only sends `plan_id` and an active status; this
 * module keeps that payload shape while mirroring the backend constraints.
 */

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

/** Build the request body: `plan_id` plus the active status the UI uses. */
export const buildSubscriptionAssignPayload = (
  values: SubscriptionAssignFormValues,
) => ({
  plan_id: Number(values.planId),
  status: "active" as const,
});
