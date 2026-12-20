"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import {
  ACCESS_TOKEN_KEY,
  expireAdminSession,
  readAccessToken,
  readSessionExpiry,
} from "@/lib/admin-session";

const MAX_TIMEOUT_MS = 2_147_483_647;
const MIN_RECHECK_INTERVAL_MS = 10_000;
export const ADMIN_SESSION_RETRY_DELAYS_MS = [2_000, 4_000, 8_000] as const;

const fetchAuthMe = async (): Promise<unknown> => (await api.get("/auth/me")).data;

const getStatus = (error: unknown): number | undefined => {
  const status = (error as { response?: { status?: unknown } } | null | undefined)?.response
    ?.status;
  return typeof status === "number" ? status : undefined;
};

const isTransientStatus = (status: number | undefined): boolean =>
  status === undefined || status >= 500;

export function useAdminSessionGuard() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let disposed = false;
    let expiryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let expiryAt: number | null = null;
    let retryAttempt = 0;
    let epoch = 0;
    let lastCheckAt = 0;
    let activeCheck: { token: string; epoch: number } | null = null;

    const clearExpiryTimer = () => {
      if (expiryTimer !== null) {
        clearTimeout(expiryTimer);
        expiryTimer = null;
      }
    };

    const clearRetryTimer = () => {
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
    };

    const clearTimers = () => {
      clearExpiryTimer();
      clearRetryTimer();
    };

    const scheduleExpiry = (token: string, expiresAt: number | null) => {
      clearExpiryTimer();
      expiryAt = expiresAt;
      if (expiresAt === null) return;

      const now = Date.now();
      if (expiresAt <= now) {
        expireAdminSession(token);
        return;
      }

      const delay = Math.min(expiresAt - now, MAX_TIMEOUT_MS);
      expiryTimer = setTimeout(() => {
        expiryTimer = null;
        if (disposed || readAccessToken() !== token) return;

        const remaining = (expiryAt ?? 0) - Date.now();
        if (remaining > 0) {
          scheduleExpiry(token, expiryAt);
          return;
        }
        expireAdminSession(token);
      }, delay);
    };

    const scheduleRetry = (token: string, isolated: boolean, checkEpoch: number) => {
      if (retryTimer !== null || expiryAt !== null) return;
      if (retryAttempt >= ADMIN_SESSION_RETRY_DELAYS_MS.length) return;

      const delay = ADMIN_SESSION_RETRY_DELAYS_MS[retryAttempt];
      retryAttempt += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (disposed || checkEpoch !== epoch || readAccessToken() !== token) return;

        lastCheckAt = Date.now();
        void checkSession(token, isolated, checkEpoch);
      }, delay);
    };

    const checkSession = async (token: string, isolated: boolean, checkEpoch: number) => {
      if (disposed || checkEpoch !== epoch || readAccessToken() !== token) return;
      if (activeCheck && activeCheck.token === token && activeCheck.epoch === checkEpoch) {
        return;
      }

      const check = { token, epoch: checkEpoch };
      activeCheck = check;

      try {
        const payload = isolated
          ? await fetchAuthMe()
          : await queryClient.fetchQuery({
              queryKey: queryKeys.authMe,
              queryFn: fetchAuthMe,
              staleTime: 0,
              retry: false,
            });

        if (disposed || checkEpoch !== epoch || readAccessToken() !== token) return;

        const expiresAt = readSessionExpiry(payload);
        if (expiresAt !== null && expiresAt <= Date.now()) {
          clearTimers();
          expireAdminSession(token);
          return;
        }

        clearRetryTimer();
        retryAttempt = 0;
        if (isolated) queryClient.setQueryData(queryKeys.authMe, payload);
        scheduleExpiry(token, expiresAt);
      } catch (error) {
        if (disposed || checkEpoch !== epoch || readAccessToken() !== token) return;

        const status = getStatus(error);
        if (status === 401) {
          clearTimers();
          expireAdminSession(token);
          return;
        }

        if (!isTransientStatus(status)) {
          clearRetryTimer();
          return;
        }

        scheduleRetry(token, isolated, checkEpoch);
      } finally {
        if (activeCheck === check) activeCheck = null;
      }
    };

    const runCheck = (isolated = false) => {
      if (disposed) return;

      const token = readAccessToken();
      if (!token) {
        clearTimers();
        expireAdminSession();
        return;
      }

      lastCheckAt = Date.now();
      void checkSession(token, isolated, epoch);
    };

    const recheckOnResume = () => {
      if (disposed) return;
      if (Date.now() - lastCheckAt < MIN_RECHECK_INTERVAL_MS) return;
      runCheck(false);
    };

    const onFocus = () => recheckOnResume();

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") recheckOnResume();
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== ACCESS_TOKEN_KEY && event.key !== null) return;

      epoch += 1;
      activeCheck = null;
      clearTimers();
      expiryAt = null;

      const token = readAccessToken();
      if (!token) {
        void queryClient.cancelQueries({ queryKey: queryKeys.authMe });
        expireAdminSession();
        return;
      }

      void queryClient.cancelQueries({ queryKey: queryKeys.authMe });
      retryAttempt = 0;
      runCheck(true);
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("storage", onStorage);
    runCheck(false);

    return () => {
      disposed = true;
      clearTimers();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [queryClient]);
}

export function AdminSessionGuard() {
  useAdminSessionGuard();
  return null;
}

export default AdminSessionGuard;
