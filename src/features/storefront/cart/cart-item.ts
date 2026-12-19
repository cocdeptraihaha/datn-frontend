export function formatCartVariantOptions(
  options: Record<string, string> | null | undefined,
): string {
  if (!options) return "";
  return Object.entries(options)
    .map(([key, value]) => `${key}: ${value}`)
    .join(" / ");
}

export function readCartErrorMessage(error: unknown): string | undefined {
  return (error as { response?: { data?: { message?: string } } } | null | undefined)
    ?.response?.data?.message;
}
