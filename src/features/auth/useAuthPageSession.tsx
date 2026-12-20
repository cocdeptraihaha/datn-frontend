"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { getApiBaseUrl } from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { readApiError } from "@/lib/auth-storefront-schema";
import { adminDestination, type LoginUser } from "./loginDestination";

type Router = ReturnType<typeof useRouter>;

export const enterAdmin = (router: Router, destination: string) => {
  if (destination.startsWith("/")) {
    router.replace(destination);
  } else {
    window.location.replace(destination);
  }
};

export type AuthPageSessionStatus = "checking" | "ready" | "unavailable";

const SERVER_SNAPSHOT = "server";
const BYPASS_SNAPSHOT = "bypass";
const NO_TOKEN_SNAPSHOT = "none";
const TOKEN_PREFIX = "token:";

const readAuthSnapshot = (): string => {
  try {
    if (new URLSearchParams(window.location.search).get("switch") === "1") {
      return BYPASS_SNAPSHOT;
    }
    const token = localStorage.getItem("access_token");
    return token ? `${TOKEN_PREFIX}${token}` : NO_TOKEN_SNAPSHOT;
  } catch {
    return NO_TOKEN_SNAPSHOT;
  }
};

const getServerSnapshot = () => SERVER_SNAPSHOT;

const subscribeToAuthStorage = (onChange: () => void) => {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === "access_token") onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
};

const readToken = (): string | null => {
  try {
    return localStorage.getItem("access_token");
  } catch {
    return null;
  }
};

const clearStoredToken = () => {
  try {
    localStorage.removeItem("access_token");
  } catch {
    // Ignore storage failures: the invalid token cannot be reused here.
  }
};

type SessionOutcome = { token: string; status: "ready" | "unavailable" };

export function useAuthPageSession() {
  const router = useRouter();
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  });

  const snapshot = useSyncExternalStore(
    subscribeToAuthStorage,
    readAuthSnapshot,
    getServerSnapshot,
  );
  const token = snapshot.startsWith(TOKEN_PREFIX)
    ? snapshot.slice(TOKEN_PREFIX.length)
    : null;

  const [completed, setCompleted] = useState(false);
  const completedRef = useRef(false);
  const requestIdRef = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const [outcome, setOutcome] = useState<SessionOutcome | null>(null);

  const complete = useCallback(() => {
    completedRef.current = true;
    requestIdRef.current += 1;
    setCompleted(true);
  }, []);

  const retry = useCallback(() => {
    if (completedRef.current) return;
    setOutcome(null);
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    if (completedRef.current) return;
    if (!token) return;

    const id = ++requestIdRef.current;
    let active = true;

    const recheckToken = () => {
      if (active && id === requestIdRef.current) {
        setAttempt((current) => current + 1);
      }
    };

    axios
      .get(`${getApiBaseUrl()}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((response) => {
        if (!active || id !== requestIdRef.current || completedRef.current) return;
        if (readToken() !== token) {
          recheckToken();
          return;
        }
        const user = unwrapData<LoginUser | null | undefined>(response?.data);
        if (!user || typeof user !== "object" || Array.isArray(user)) {
          console.error("auth session validation returned an invalid payload");
          setOutcome({ token, status: "unavailable" });
          return;
        }
        const destination = adminDestination(user);
        if (destination.message) toast.error(destination.message);
        enterAdmin(routerRef.current, destination.url);
      })
      .catch((error: unknown) => {
        if (!active || id !== requestIdRef.current || completedRef.current) return;
        if (readToken() !== token) {
          recheckToken();
          return;
        }
        const info = readApiError(error);
        if (info.status === 401) {
          clearStoredToken();
          setOutcome({ token, status: "ready" });
          return;
        }
        console.error("auth session validation failed", info.status ?? "network");
        setOutcome({ token, status: "unavailable" });
      });

    return () => {
      active = false;
    };
  }, [attempt, token]);

  let status: AuthPageSessionStatus;
  if (completed) {
    status = "ready";
  } else if (snapshot === SERVER_SNAPSHOT) {
    status = "checking";
  } else if (snapshot === BYPASS_SNAPSHOT || snapshot === NO_TOKEN_SNAPSHOT) {
    status = "ready";
  } else if (outcome && outcome.token === token) {
    status = outcome.status;
  } else {
    status = "checking";
  }

  return { status, retry, complete };
}
