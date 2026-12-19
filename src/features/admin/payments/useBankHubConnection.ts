"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

export type BankHubConnectionStatus = {
  enabled: boolean;
  account: { bank_name: string; account_holder: string; last_four: string } | null;
};

const endpoint = "/admin/payments/sepay-bank-hub";

export function useBankHubConnection(tenantId: string) {
  const [hostedLink, setHostedLink] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const status = useQuery({
    queryKey: ["admin", "payments", "sepay-bank-hub", tenantId],
    queryFn: async () =>
      unwrapData<BankHubConnectionStatus>((await api.get(endpoint)).data),
    refetchInterval: ({ state }) =>
      hostedLink && !state.data?.account ? 6000 : false,
    retry: false,
  });

  const link = useMutation({
    mutationFn: async () =>
      unwrapData<{ hosted_link_url: string }>(
        (await api.post(`${endpoint}/link`)).data,
      ),
    onSuccess: ({ hosted_link_url }) => {
      setNotice(null);
      setHostedLink(hosted_link_url);
    },
  });

  const { refetch } = status;

  useEffect(() => {
    if (!hostedLink) return;

    let hostedLinkOrigin: string;
    try {
      hostedLinkOrigin = new URL(hostedLink).origin;
    } catch {
      return;
    }

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== hostedLinkOrigin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;

      const type = event.data?.event;
      if (type === "FINISHED_BANK_ACCOUNT_LINK") {
        setNotice("Đã hoàn tất liên kết. Đang xác minh tài khoản…");
        void refetch();
        return;
      }
      if (type === "BANKHUB_CLOSE_LINK") {
        setHostedLink(null);
        setNotice("Bạn đã đóng cửa sổ liên kết.");
        return;
      }
      if (
        type === "BANKHUB_SESSION_EXPIRED" ||
        type === "BANKHUB_TOKEN_EXPIRED"
      ) {
        setHostedLink(null);
        setNotice("Phiên liên kết đã hết hạn. Vui lòng tạo phiên mới.");
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [hostedLink, refetch]);

  const closeHostedLink = () => {
    setHostedLink(null);
    setNotice("Bạn đã đóng cửa sổ liên kết.");
  };

  return { status, link, hostedLink, notice, iframeRef, closeHostedLink };
}
