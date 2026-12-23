"use client";

import { useState } from "react";
import { buildPaymentReportParams } from "./payment-report-utils";
import { useDateRangeFilter } from "@/hooks/use-date-range-filter";

export function usePaymentReportFilters() {
  const { from, to, setFrom, setTo, setRange, resetRange } = useDateRangeFilter();
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");

  const params = buildPaymentReportParams(from, to, method, status);
  const hasFilters = Boolean(from || to || method || status);

  const resetFilters = () => {
    resetRange();
    setMethod("");
    setStatus("");
  };

  return {
    from,
    setFrom,
    to,
    setTo,
    setRange,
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
