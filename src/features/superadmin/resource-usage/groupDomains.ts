import type { DomainItem } from "../domains/types";

export function groupDomains(items: DomainItem[]): Map<string, DomainItem[]> {
  const groups = new Map<string, DomainItem[]>();
  for (const item of items) {
    const id = String(item.tenant_id ?? item.tenant?.id ?? "");
    if (!id) continue;
    const group = groups.get(id);
    if (group) {
      group.push(item);
    } else {
      groups.set(id, [item]);
    }
  }
  return groups;
}

export function matchesDomain(
  items: DomainItem[] | undefined,
  needle: string,
): boolean {
  if (!items?.length) return false;
  const query = needle.toLowerCase();
  return items.some((item) => {
    const domain = item.domain;
    return typeof domain === "string" && domain.toLowerCase().includes(query);
  });
}
