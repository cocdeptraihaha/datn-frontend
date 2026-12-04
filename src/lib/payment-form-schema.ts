import { z } from "zod";
import { parseVndAmount } from "./format";

/**
 * Shared client-side contract for recording COD money evidence (customer
 * collection and shop remittance). Rules mirror the Laravel
 * `RecordCodCollectionRequest` used by both endpoints:
 * - `amount_dong` is an optional integer >= 0 defaulted by the backend;
 * - `reference` is an optional string up to 120 characters.
 *
 * The amount field keeps a readable, grouped VND string (e.g. "360.000") and
 * accepts only whole đồng, so a cancelled or malformed entry never posts a
 * monetary event.
 */

export const COD_REFERENCE_MAX = 120;

export type CodEvidenceKind = "collection" | "remittance";

export const codEvidenceSchema = z.object({
  reference: z
    .string()
    .max(COD_REFERENCE_MAX, `Mã chứng từ tối đa ${COD_REFERENCE_MAX} ký tự.`),
  amount: z.string().superRefine((raw, ctx) => {
    if (parseVndAmount(raw) === null) {
      ctx.addIssue({
        code: "custom",
        message: "Số tiền phải là số nguyên VND không âm (ví dụ 360000 hoặc 360.000).",
      });
    }
  }),
});

export type CodEvidenceFormValues = z.infer<typeof codEvidenceSchema>;

/** Expand a shorthand amount into the readable, grouped input default. */
export const formatCodAmountInput = (amountDong: number): string =>
  Number(amountDong).toLocaleString("vi-VN");

/** Build the confirm payload; an empty reference becomes `null`. */
export const buildCodEvidencePayload = (values: CodEvidenceFormValues) => ({
  reference: values.reference.trim() || null,
  amountDong: parseVndAmount(values.amount) as number,
});

export type MappedCodApiErrors = {
  amount?: string;
  reference?: string;
  unmapped: string[];
};

const firstMessage = (value: string[] | string | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : typeof value === "string" ? value : undefined;

/** Map a Laravel 422 onto the COD dialog fields. */
export const mapCodApiErrors = (
  errors: Record<string, string[] | string> | undefined,
): MappedCodApiErrors => {
  const mapped: MappedCodApiErrors = { unmapped: [] };
  if (!errors) return mapped;

  for (const [key, value] of Object.entries(errors)) {
    const message = firstMessage(value);
    if (!message) continue;

    if (key === "amount_dong" || key === "amount") mapped.amount = message;
    else if (key === "reference") mapped.reference = message;
    else mapped.unmapped.push(message);
  }

  return mapped;
};
