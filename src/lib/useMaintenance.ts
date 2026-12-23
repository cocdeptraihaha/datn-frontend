"use client";

import { useEffect, useRef, useState } from "react";
import Pusher from "pusher-js";
import { getApiBaseUrl } from "@/lib/api";

type MaintenanceScope = "storefront" | "merchant_admin";

const FALLBACK_MESSAGE = "Hệ thống đang bảo trì. Vui lòng thử lại sau.";
const POLL_INTERVAL_MS = 30000;
const REQUEST_TIMEOUT_MS = 8000;

export function useMaintenance(scope: MaintenanceScope): string | null {
  const [message, setMessage] = useState<string | null>(null);
  const activeRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    let disposed = false;

    const load = async () => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const seq = ++requestSeqRef.current;
      const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const response = await fetch(`${getApiBaseUrl()}/maintenance-status/${scope}`, {
          method: "GET",
          cache: "no-store",
          credentials: "omit",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data: unknown = await response.json();
        if (disposed || controller.signal.aborted || seq !== requestSeqRef.current) return;
        if (!data || typeof data !== "object") return;
        const { enabled, message: rawMessage } = data as { enabled?: unknown; message?: unknown };
        if (typeof enabled !== "boolean") return;
        if (activeRef.current && !enabled) {
          activeRef.current = false;
          controllerRef.current = null;
          window.location.reload();
          return;
        }
        activeRef.current = enabled;
        setMessage(
          enabled
            ? typeof rawMessage === "string" && rawMessage.trim()
              ? rawMessage.trim()
              : FALLBACK_MESSAGE
            : null,
        );
      } catch {
        return;
      } finally {
        clearTimeout(timeoutId);
        if (controllerRef.current === controller) controllerRef.current = null;
      }
    };

    void load();
    const intervalId = window.setInterval(() => void load(), POLL_INTERVAL_MS);
    const onFocus = () => void load();
    const onOnline = () => void load();
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);

    let pusher: Pusher | null = null;
    let channel: ReturnType<Pusher["subscribe"]> | null = null;
    const key = process.env.NEXT_PUBLIC_REVERB_APP_KEY;
    if (key) {
      const port = Number(process.env.NEXT_PUBLIC_REVERB_PORT) || 8085;
      pusher = new Pusher(key, {
        cluster: "mt1",
        wsHost: process.env.NEXT_PUBLIC_REVERB_HOST || window.location.hostname,
        wsPort: port,
        wssPort: port,
        forceTLS: window.location.protocol === "https:",
        enabledTransports: ["ws", "wss"],
        disableStats: true,
      });
      channel = pusher.subscribe("platform.maintenance");
      channel.bind("maintenance.changed", () => void load());
      channel.bind("pusher:subscription_succeeded", () => void load());
    }

    return () => {
      disposed = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      controllerRef.current?.abort();
      controllerRef.current = null;
      channel?.unbind_all();
      pusher?.disconnect();
    };
  }, [scope]);

  return message;
}
