import { z } from "zod";
import { parseVndAmount } from "./format";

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

export const formatCodAmountInput = (amountDong: number): string =>
  Number(amountDong).toLocaleString("vi-VN");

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
