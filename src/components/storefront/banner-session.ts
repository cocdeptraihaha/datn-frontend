export const popupKey = (shop: string, id: string) => `storefront-banner-${shop}-${id}`;

export function safeSessionGet(shop: string, id: string): boolean {
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(popupKey(shop, id)) === "1";
  } catch {
    return false;
  }
}

export function safeSessionSet(shop: string, id: string) {
  try {
    window.sessionStorage.setItem(popupKey(shop, id), "1");
  } catch {
  }
}
