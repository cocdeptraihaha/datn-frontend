import { isCancel, type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";

type RetryableConfig = InternalAxiosRequestConfig & { __retryCount?: number };

/**
 * `php artisan serve` on Windows is single-threaded and resets some concurrent
 * connections (the browser loads several API endpoints at once), so retry
 * idempotent GET requests that failed without any response. Register this
 * before error-logging interceptors so only the final failure is logged.
 */
export const attachNetworkRetry = (instance: AxiosInstance, maxRetries = 2) => {
  instance.interceptors.response.use(undefined, async (error: AxiosError) => {
    if (isCancel(error)) return Promise.reject(error);

    const config = error.config as RetryableConfig | undefined;
    if (
      config &&
      !error.response &&
      (config.method ?? "get").toLowerCase() === "get" &&
      (config.__retryCount ?? 0) < maxRetries
    ) {
      const attempt = (config.__retryCount ?? 0) + 1;
      config.__retryCount = attempt;
      await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
      return instance.request(config);
    }
    return Promise.reject(error);
  });
};
