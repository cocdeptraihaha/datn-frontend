// A contact address is text, never an arbitrary URL or mailto header.
export function supportContactAddress(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const address = value.trim();
  return address.length <= 254 && /^[^\s@]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(address) && !Array.from(address).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)
    ? address
    : null;
}

export function supportMailto(address: string): string {
  return "mailto:" + encodeURIComponent(address).replace("%40", "@");
}
