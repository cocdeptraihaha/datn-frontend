export type ApiErrorDetails = {
  status?: number;
  code?: string;
  message?: string;
  fieldErrors: Record<string, string[] | string>;
};

export const readApiErrorDetails = (error: unknown): ApiErrorDetails => {
  const response = (
    error as {
      response?: {
        status?: number;
        data?: {
          message?: string;
          code?: string;
          errors?: Record<string, string[] | string>;
        };
      };
    }
  )?.response;
  const data = response?.data;
  return {
    status: response?.status,
    code: data?.code,
    message: data?.message,
    fieldErrors:
      data?.errors && typeof data.errors === "object" ? data.errors : {},
  };
};
