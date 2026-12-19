import { isAxiosError } from "axios";

export type DraftKey = { id: string; value: string };

let draftKeySeq = 0;
export const makeDraftKey = (value = ""): DraftKey => ({
  id: `key-${(draftKeySeq += 1)}`,
  value,
});

export const normalizeText = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("vi");

export const normalizeKey = (value: string): string =>
  value.normalize("NFC").toLocaleLowerCase("vi");

export function describeError(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: unknown; errors?: unknown }
      | undefined;
    if (data && typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
    if (data?.errors && typeof data.errors === "object") {
      const first = Object.values(data.errors as Record<string, unknown>).flat()[0];
      if (typeof first === "string" && first.trim()) return first;
    }
    if (
      error.message.trim() &&
      !/^Request failed with status code \d+$/.test(error.message)
    ) {
      return error.message;
    }
    return "Không thực hiện được thao tác. Vui lòng thử lại.";
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return "Không thực hiện được thao tác. Vui lòng thử lại.";
}

export type ParsedDraft =
  | { ok: true; name: string; fields: string[] }
  | { ok: false; error: string };

export function parseDraft(rawName: string, rawKeys: DraftKey[]): ParsedDraft {
  const name = rawName.trim();
  if (!name) return { ok: false, error: "Vui lòng nhập tên mẫu thông số." };
  if (name.length > 100)
    return { ok: false, error: "Tên mẫu tối đa 100 ký tự." };

  const fields: string[] = [];
  const seen = new Set<string>();

  for (const row of rawKeys) {
    const value = row.value.trim();
    if (!value) continue;
    if (value.length > 160) {
      return {
        ok: false,
        error: `Khóa "${value.slice(0, 40)}…" vượt quá 160 ký tự.`,
      };
    }
    const fingerprint = normalizeKey(value);
    if (seen.has(fingerprint)) {
      return {
        ok: false,
        error: `Khóa "${value}" bị trùng với khóa khác.`,
      };
    }
    seen.add(fingerprint);
    fields.push(value);
  }

  if (fields.length === 0)
    return { ok: false, error: "Cần ít nhất 1 khóa thông số." };
  if (fields.length > 50)
    return { ok: false, error: "Tối đa 50 khóa thông số." };

  return { ok: true, name, fields };
}

export const primaryButton =
  "inline-flex items-center justify-center rounded-md bg-[var(--app-primary)] px-3 py-2 text-sm font-medium text-[var(--app-primary-foreground)] transition hover:bg-[var(--app-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";
export const secondaryButton =
  "inline-flex items-center justify-center rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";
export const dangerButton =
  "inline-flex items-center justify-center rounded-md border border-[var(--app-danger-border)] bg-background px-3 py-2 text-sm font-medium text-[var(--app-danger)] transition hover:bg-[var(--app-danger-bg)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-danger)] disabled:cursor-not-allowed disabled:opacity-50";
export const inputClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)] disabled:opacity-60";
