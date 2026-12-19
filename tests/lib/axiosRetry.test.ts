import { AxiosError, CanceledError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attachNetworkRetry } from "@/lib/axiosRetry";

type ErrorHandler = (error: unknown) => Promise<unknown>;

type RetryableConfig = InternalAxiosRequestConfig & { __retryCount?: number };

const makeInstance = () => {
  const handlers: ErrorHandler[] = [];
  const request = vi.fn(async (config: InternalAxiosRequestConfig) => ({ data: config }));
  const instance = {
    interceptors: {
      response: {
        use: (_onFulfilled: unknown, onRejected: ErrorHandler) => {
          handlers.push(onRejected);
          return 0;
        },
      },
    },
    request,
  } as unknown as AxiosInstance;

  attachNetworkRetry(instance, 2);
  return { handlers, request };
};

const configFor = (method = "get", retryCount?: number): RetryableConfig => {
  const config = { method } as RetryableConfig;
  if (retryCount !== undefined) config.__retryCount = retryCount;
  return config;
};

const networkError = (config: InternalAxiosRequestConfig) =>
  new AxiosError("Network Error", AxiosError.ERR_NETWORK, config);

describe("attachNetworkRetry", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("retries network GET failures up to two times with backoff", async () => {
    const { handlers, request } = makeInstance();
    const config = configFor("get");

    const promise = handlers[0](networkError(config));
    expect(request).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(249);
    expect(request).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ __retryCount: 1 }));
    await expect(promise).resolves.toEqual({
      data: expect.objectContaining({ __retryCount: 1 }),
    });
  });

  it("stops after the configured retry count", async () => {
    const { handlers, request } = makeInstance();
    const config = configFor("get", 2);
    const error = networkError(config);

    await expect(handlers[0](error)).rejects.toBe(error);
    expect(request).not.toHaveBeenCalled();
  });

  it("does not retry writes, server responses or cancellations", async () => {
    const { handlers, request } = makeInstance();
    const handler = handlers[0];

    const writeError = networkError(configFor("post"));
    await expect(handler(writeError)).rejects.toBe(writeError);

    const responseConfig = configFor("get");
    const serverError = new AxiosError(
      "Service Unavailable",
      AxiosError.ERR_BAD_RESPONSE,
      responseConfig,
      undefined,
      { status: 503, statusText: "Service Unavailable", data: {}, headers: {}, config: responseConfig },
    );
    await expect(handler(serverError)).rejects.toBe(serverError);

    const canceled = new CanceledError("canceled");
    await expect(handler(canceled)).rejects.toBe(canceled);

    expect(request).not.toHaveBeenCalled();
  });
});
