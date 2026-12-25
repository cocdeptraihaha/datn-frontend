"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

export type BankHubConnectionStatus = {
  enabled: boolean;
  account: { bank_name: string; account_holder: string; last_four: string } | null;
};

type HostedPurpose = "link" | "unlink";
type HostedSession = { purpose: HostedPurpose; url: string; origin: string };

const endpoint = "/admin/payments/sepay-bank-hub";
const finishEvents = {
  link: "FINISHED_BANK_ACCOUNT_LINK",
  unlink: "FINISHED_BANK_ACCOUNT_UNLINK",
} as const;

function validateHostedSession(url: string, purpose: HostedPurpose): HostedSession {
  const parsed = new URL(url);
  if (
    parsed.protocol !== "https:" ||
    !/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+sepay\.vn$/i.test(parsed.hostname) ||
    parsed.username ||
    parsed.password ||
    parsed.port
  ) {
    throw new Error("Invalid SePay hosted link");
  }
  return { purpose, url: parsed.href, origin: parsed.origin };
}

export function useBankHubConnection(tenantId: string) {
  const [session, setSession] = useState<HostedSession | null>(null);
  const sessionRef = useRef<HostedSession | null>(null);
  const [pendingVerification, setPendingVerification] = useState<HostedPurpose | null>(null);
  const [verifying, setVerifying] = useState(false);
  const verifyingRef = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const headers = { "X-Tenant-Id": tenantId };

  const status = useQuery({
    queryKey: ["admin", "payments", "sepay-bank-hub", tenantId],
    queryFn: async ({ signal }) =>
      unwrapData<BankHubConnectionStatus>((await api.get(endpoint, { headers, signal })).data),
    refetchInterval: ({ state }) =>
      session?.purpose === "link" && state.data?.enabled === true && !state.data.account ? 6000 : false,
    refetchOnWindowFocus: session?.purpose !== "unlink",
    refetchOnReconnect: session?.purpose !== "unlink",
    retry: false,
  });

  // Linking already polls for its verified account. Unlinking never hides the
  // account or the provider window before the expected event is confirmed.
  const hostedSession = session?.purpose === "link" && status.data?.account ? null : session;

  // Adjust this component's session once the provider-backed query confirms
  // linking. Retire the old iframe so a later disconnect cannot resurrect it.
  if (session?.purpose === "link" && status.data?.enabled && status.data.account) {
    setSession(null);
    setPendingVerification(null);
    setNotice("Đã liên kết tài khoản ngân hàng.");
  }

  const action = useMutation({
    mutationFn: async (purpose: HostedPurpose) => {
      const response = unwrapData<{ hosted_link_url: string }>(
        (await api.post(`${endpoint}/${purpose}`, {}, { headers })).data,
      );
      return validateHostedSession(response.hosted_link_url, purpose);
    },
    onMutate: () => {
      setNotice(null);
      setPendingVerification(null);
    },
    onSuccess: (next) => {
      sessionRef.current = next;
      setSession(next);
    },
  });

  const { refetch } = status;

  // Never infer success from the message or a cached query. Only a fresh,
  // successful provider-backed GET can confirm the current tenant's result.
  const verify = useCallback(async (purpose: HostedPurpose) => {
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    setVerifying(true);
    setPendingVerification(purpose);
    setNotice(purpose === "unlink" ? "Đang xác minh hủy liên kết…" : "Đang xác minh liên kết…");
    try {
      const result = await refetch({ cancelRefetch: true, throwOnError: true });
      const verified = result.isSuccess && result.data?.enabled === true && (
        purpose === "unlink" ? result.data.account === null : Boolean(result.data.account)
      );
      if (verified) {
        if (purpose === "link") {
          sessionRef.current = null;
          setSession(null);
        }
        setPendingVerification(null);
        setNotice(purpose === "unlink" ? "Đã hủy liên kết tài khoản ngân hàng." : "Đã liên kết tài khoản ngân hàng.");
      } else {
        setNotice(purpose === "unlink"
          ? "Chưa xác minh được việc hủy liên kết. Vui lòng kiểm tra lại kết nối."
          : "Chưa xác minh được liên kết. Vui lòng kiểm tra lại kết nối.");
      }
    } catch {
      setNotice(purpose === "unlink"
        ? "Chưa xác minh được việc hủy liên kết. Vui lòng kiểm tra lại kết nối."
        : "Chưa xác minh được liên kết. Vui lòng kiểm tra lại kết nối.");
    } finally {
      verifyingRef.current = false;
      setVerifying(false);
    }
  }, [refetch]);

  const dismissSession = useCallback((current: HostedSession, reason: "close" | "expired") => {
    if (sessionRef.current !== current) return;
    sessionRef.current = null;
    setSession(null);
    setPendingVerification(null);
    const description = current.purpose === "unlink" ? "hủy liên kết" : "liên kết";
    setNotice(reason === "expired"
      ? `Phiên ${description} đã hết hạn. Vui lòng tạo phiên mới.`
      : `Bạn đã đóng cửa sổ ${description}. Chưa xác minh kết quả.`);
  }, []);

  useEffect(() => {
    if (!hostedSession) return;

    const onMessage = (event: MessageEvent) => {
      const source = iframeRef.current?.contentWindow;
      if (!source || event.origin !== hostedSession.origin || event.source !== source) return;
      if (sessionRef.current !== hostedSession) return;

      const type = event.data?.event;
      if (type === finishEvents[hostedSession.purpose]) {
        if (hostedSession.purpose === "unlink") {
          sessionRef.current = null; // A repeated unlink event cannot trigger another check.
          setSession(null);
        }
        // Keep the normal link session/polling until the provider-backed GET
        // confirms an account (or the user cancels it).
        void verify(hostedSession.purpose);
      } else if (type === "BANKHUB_CLOSE_LINK") {
        dismissSession(hostedSession, "close");
      } else if (type === "BANKHUB_SESSION_EXPIRED" || type === "BANKHUB_TOKEN_EXPIRED") {
        dismissSession(hostedSession, "expired");
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [hostedSession, verify, dismissSession]);

  const closeHostedLink = () => {
    if (hostedSession) dismissSession(hostedSession, "close");
  };

  const refresh = () => pendingVerification ? void verify(pendingVerification) : void refetch();

  const displayNotice = pendingVerification === "link" && status.data?.enabled && status.data.account && !verifying
    ? "Đã liên kết tài khoản ngân hàng." : notice;

  return { status, action, hostedSession, notice: displayNotice, iframeRef, verifying, closeHostedLink, refresh };
}
