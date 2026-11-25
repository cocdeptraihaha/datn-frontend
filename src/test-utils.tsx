import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

/** Retry is off so tests fail fast instead of waiting on backoff delays. */
export const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

export function QueryWrapper({ children }: { children: React.ReactNode }) {
  const [client] = useState(createTestQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
