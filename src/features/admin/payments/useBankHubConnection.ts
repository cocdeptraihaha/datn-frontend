"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

export type BankHubConnectionStatus = {
  enabled: boolean;
  active_account_keys?: string[] | null;
  account: {
    account_key?: string;
    bank_name: string;
    account_holder: string;
    last_four: string;
    qr_status?: "ready" | "bank_api_disconnected" | "virtual_account_required" | "account_type_unverified" | "not_linked";
  } | null;
};

type HostedPurpose = "link" | "unlink";
type HostedAction = { purpose: "link" } | { purpose: "unlink"; accountKey: string };
type Verification = { purpose: "link" } | { purpose: "unlink"; targetKey: string };
type HostedSession = Verification & { url: string; origin: string };

const isAccountKey = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

function confirmsUnlink(status: BankHubConnectionStatus | undefined, targetKey: string) {
  const active = status?.active_account_keys;
  if (!status?.enabled || !Array.isArray(active) || !active.every(isAccountKey)) {
    return false;
  }
  // Reject contradictory/incomplete responses, not just a selected-account change.
  if (status.account && (!isAccountKey(status.account.account_key) || !active.includes(status.account.account_key))) {
    return false;
  }
  return !active.includes(targetKey);
}

const endpoint = "/admin/payments/sepay-bank-hub";
const linkSuccess = "Đã liên kết tài khoản ngân hàng.";
const unlinkSuccess = "Đã hủy liên kết tài khoản ngân hàng.";
const finishEvents = {
  link: "FINISHED_BANK_ACCOUNT_LINK",
  unlink: "FINISHED_BANK_ACCOUNT_UNLINK",
} as const;

function validateHostedSession(url: string, purpose: HostedPurpose, targetKey?: string): HostedSession {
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
  if (purpose === "unlink") {
    if (!isAccountKey(targetKey)) throw new Error("Invalid SePay unlink target");
    return { purpose, targetKey, url: parsed.href, origin: parsed.origin };
  }

  return { purpose, url: parsed.href, origin: parsed.origin };
}

export function useBankHubConnection(tenantId: string) {
  const [session, setSession] = useState<HostedSession | null>(null);
  const sessionRef = useRef<HostedSession | null>(null);
  const [pendingVerification, setPendingVerification] = useState<Verification | null>(null);
  const [verifiedUnlinkKey, setVerifiedUnlinkKey] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const verifyingRef = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const headers = { "X-Tenant-Id": tenantId };

  const status = useQuery({
    queryKey: ["admin", "payments", "sepay-bank-hub", tenantId],
    // The app's default cache freshness must not substitute for a new
    // provider-backed connection check when reopening the payment page.
    staleTime: 0,
    refetchOnMount: "always",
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
    setNotice(linkSuccess);
  }

  const action = useMutation({
    mutationFn: async (action: HostedAction) => {
      const body = action.purpose === "unlink" ? { expected_account_key: action.accountKey } : {};
      const response = unwrapData<{ hosted_link_url: string; verification_key?: string }>(
        (await api.post(`${endpoint}/${action.purpose}`, body, { headers })).data,
      );
      if (action.purpose === "unlink" && response.verification_key !== action.accountKey) {
        throw new Error("SePay unlink target changed");
      }
      return validateHostedSession(response.hosted_link_url, action.purpose, response.verification_key);
    },
    onMutate: () => {
      setNotice(null);
      setPendingVerification(null);
      setVerifiedUnlinkKey(null);
    },
    onSuccess: (next) => {
      sessionRef.current = next;
      setSession(next);
    },
  });

  const { refetch } = status;

  // Never infer success from the message or a cached query. Only a fresh,
  // successful provider-backed GET can confirm the current tenant's result.
  const verify = useCallback(async (verification: Verification) => {
    const { purpose } = verification;
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    setVerifying(true);
    setPendingVerification(verification);
    setNotice(purpose === "unlink" ? "Đang xác minh hủy liên kết…" : "Đang xác minh liên kết…");
    try {
      const result = await refetch({ cancelRefetch: true, throwOnError: true });
      const verified = result.isSuccess && result.data?.enabled === true && (
        verification.purpose === "unlink"
          ? confirmsUnlink(result.data, verification.targetKey)
          : Boolean(result.data.account)
      );
      if (verified) {
        if (purpose === "link") {
          sessionRef.current = null;
          setSession(null);
        }
        setPendingVerification(null);
        setVerifiedUnlinkKey(verification.purpose === "unlink" ? verification.targetKey : null);
        setNotice(purpose === "unlink" ? unlinkSuccess : linkSuccess);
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
        void verify(hostedSession.purpose === "unlink"
          ? { purpose: "unlink", targetKey: hostedSession.targetKey }
          : { purpose: "link" });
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

  // A successful historical action must not contradict the latest provider check.
  // Account data can remain cached when a refetch fails; do not call that a success.
  const confirmed = status.isSuccess && status.data?.enabled === true;
  const linked = confirmed && Boolean(status.data?.account);
  const displayNotice = pendingVerification?.purpose === "link" && linked && !verifying
    ? linkSuccess
    : notice === linkSuccess && !linked
      ? (confirmed ? "Không tìm thấy tài khoản đang liên kết." : "Chưa xác minh được trạng thái liên kết. Vui lòng kiểm tra lại kết nối.")
      : notice === unlinkSuccess
        ? confirmed && verifiedUnlinkKey && confirmsUnlink(status.data, verifiedUnlinkKey)
          ? status.data?.account ? unlinkSuccess + " Cửa hàng vẫn còn tài khoản ngân hàng khác." : unlinkSuccess
          : null
        : notice;

  // Payment notices must not reappear from a cached account after a refresh,
  // a hosted action, or a provider response whose membership is incomplete.
  const activeKeys = status.data?.active_account_keys;
  const selectedKey = status.data?.account?.account_key;
  const isVerifiedLinked = confirmed
    && status.isFetchedAfterMount
    && !status.isFetching
    && !action.isPending
    && !hostedSession
    && !verifying
    && status.dataUpdatedAt >= action.submittedAt
    && status.data?.account?.qr_status !== "not_linked"
    && isAccountKey(selectedKey)
    && Array.isArray(activeKeys)
    && activeKeys.every(isAccountKey)
    && activeKeys.includes(selectedKey);

  return { status, action, hostedSession, notice: displayNotice, iframeRef, verifying, closeHostedLink, refresh, isVerifiedLinked };
}
