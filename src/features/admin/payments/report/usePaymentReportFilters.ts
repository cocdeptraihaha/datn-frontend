"use client";

import { useState } from "react";
import { buildPaymentReportParams } from "./payment-report-utils";

export function usePaymentReportFilters() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");

  const params = buildPaymentReportParams(from, to, method, status);
  const hasFilters = Boolean(from || to || method || status);

  const resetFilters = () => {
    setFrom("");
    setTo("");
    setMethod("");
    setStatus("");
  };

  return {
    from,
    setFrom,
    to,
    setTo,
    method,
    setMethod,
    status,
    setStatus,
    params,
    hasFilters,
    resetFilters,
  };
}

export type PaymentReportFiltersState = ReturnType<
  typeof usePaymentReportFilters
>;
