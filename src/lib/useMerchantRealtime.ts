"use client";

import { useEffect } from "react";
import Pusher from "pusher-js";
import { useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";

type RealtimeChannel = ReturnType<Pusher["subscribe"]>;

type ChannelAuthParams = {
  socketId: string;
  channelName: string;
};

type ChannelAuthData = {
  auth: string;
};

type ChannelAuthCallback = (error: Error | null, data: ChannelAuthData | null) => void;

export function useMerchantRealtime(tenantId: string | null, allowed: boolean): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const appKey = process.env.NEXT_PUBLIC_REVERB_APP_KEY;
    if (!appKey || !tenantId || typeof window === "undefined") {
      return;
    }

    const activeTenantId = tenantId;
    const abortController = new AbortController();

    const invalidateAnnouncements = (): void => {
      void queryClient.invalidateQueries({ queryKey: ["admin-announcements", activeTenantId] });
    };

    const invalidateOrders = (): void => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "order-notifications", activeTenantId] });
    };

    const customHandler = (params: ChannelAuthParams, callback: ChannelAuthCallback): void => {
      const endpoint = params.channelName.endsWith(".orders")
        ? "/admin/realtime/orders"
        : "/admin/realtime/announcements";

      void api
        .get<ChannelAuthData>(endpoint, {
          params: {
            socket_id: params.socketId,
            channel_name: params.channelName,
          },
          headers: {
            "X-Tenant-Id": activeTenantId,
          },
          signal: abortController.signal,
        })
        .then((response) => {
          callback(null, response.data);
        })
        .catch((error: unknown) => {
          if (abortController.signal.aborted) {
            return;
          }
          callback(
            error instanceof Error ? error : new Error("Merchant realtime authorization failed"),
            null,
          );
        });
    };

    const parsedPort = Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? "8085");
    const port = Number.isFinite(parsedPort) ? parsedPort : 8085;
    const host = process.env.NEXT_PUBLIC_REVERB_HOST || window.location.hostname;
    const forceTLS = window.location.protocol === "https:";

    let pusher: Pusher | null = null;
    let announcementsChannel: RealtimeChannel | null = null;
    let ordersChannel: RealtimeChannel | null = null;

    const teardown = (): void => {
      abortController.abort();
      try {
        if (announcementsChannel) {
          announcementsChannel.unbind("merchant.changed", invalidateAnnouncements);
          announcementsChannel.unbind("pusher:subscription_succeeded", invalidateAnnouncements);
        }
        if (ordersChannel) {
          ordersChannel.unbind("merchant.changed", invalidateOrders);
          ordersChannel.unbind("pusher:subscription_succeeded", invalidateOrders);
        }
        if (pusher) {
          pusher.unsubscribe(`private-merchant.${activeTenantId}.announcements`);
          if (allowed) {
            pusher.unsubscribe(`private-merchant.${activeTenantId}.orders`);
          }
          pusher.disconnect();
        }
      } catch {
        return;
      }
    };

    try {
      pusher = new Pusher(appKey, {
        cluster: "mt1",
        wsHost: host,
        wsPort: port,
        wssPort: port,
        forceTLS,
        enabledTransports: ["ws", "wss"],
        disableStats: true,
        channelAuthorization: {
          customHandler,
        },
      });

      announcementsChannel = pusher.subscribe(`private-merchant.${activeTenantId}.announcements`);
      announcementsChannel.bind("merchant.changed", invalidateAnnouncements);
      announcementsChannel.bind("pusher:subscription_succeeded", invalidateAnnouncements);

      if (allowed) {
        ordersChannel = pusher.subscribe(`private-merchant.${activeTenantId}.orders`);
        ordersChannel.bind("merchant.changed", invalidateOrders);
        ordersChannel.bind("pusher:subscription_succeeded", invalidateOrders);
      }
    } catch {
      teardown();
      pusher = null;
      announcementsChannel = null;
      ordersChannel = null;
    }

    return teardown;
  }, [tenantId, allowed, queryClient]);
}
