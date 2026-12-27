"use client";

import { useSyncExternalStore } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

export const CART_QUANTITY_DELAY = 350;
const scope = () => typeof window === "undefined" ? "" :
  JSON.stringify([window.location.host, localStorage.getItem("cart_session_id")]);

type Row = {
  scope: string;
  confirmed: number;
  wanted: number;
  running: boolean;
  timer?: ReturnType<typeof setTimeout>;
  save: (qty: number) => Promise<void>;
  fail: (error: unknown) => void;
};

const warnOnUnload = (event: BeforeUnloadEvent) => {
  event.preventDefault();
  event.returnValue = "";
};

// One short-lived draft per cart line. Both cart UIs share it, even across SPA navigation.
// The query cache remains the source of confirmed values (and owns mutation rollback).
class QuantityEdits {
  private rows = new Map<number, Row>();
  private listeners = new Set<() => void>();
  private revision = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  snapshot = () => this.revision;

  private notify() {
    this.revision++;
    if (this.rows.size) window.addEventListener("beforeunload", warnOnUnload);
    else window.removeEventListener("beforeunload", warnOnUnload);
    this.listeners.forEach(fn => fn());
  }

  get(id: number) {
    const row = this.rows.get(id);
    return row && row.scope === scope() ? row.wanted : undefined;
  }

  get pending() {
    const current = scope();
    return Array.from(this.rows.values()).some(row => row.scope === current);
  }

  private drop(id: number, row: Row) {
    clearTimeout(row.timer);
    if (this.rows.get(id) !== row) return;
    this.rows.delete(id);
    this.notify();
  }

  reset() {
    for (const [id, row] of this.rows) this.drop(id, row);
  }

  set(id: number, confirmed: number, wanted: number, save: Row["save"], fail: Row["fail"]) {
    const current = scope();
    const old = this.rows.get(id);
    if (old && old.scope !== current) this.drop(id, old);
    const row: Row = this.rows.get(id) ?? { scope: current, confirmed, wanted, running: false, save, fail };
    this.rows.set(id, row);
    row.wanted = wanted;
    clearTimeout(row.timer);
    if (!row.running && wanted === row.confirmed) return this.drop(id, row);

    row.timer = setTimeout(() => {
      row.timer = undefined;
      void this.flush(id, row);
    }, CART_QUANTITY_DELAY);
    this.notify();
  }

  private async flush(id: number, row: Row) {
    if (this.rows.get(id) !== row || row.running) return;
    if (row.scope !== scope() || row.wanted === row.confirmed) return this.drop(id, row);
    const sent = row.wanted;
    row.running = true;
    try {
      await row.save(sent);
      row.confirmed = sent;
    } catch (error) {
      if (this.rows.get(id) === row && row.scope === scope()) row.fail(error);
      return this.drop(id, row);
    } finally {
      row.running = false;
    }
    if (this.rows.get(id) !== row) return;
    if (row.wanted === sent || row.scope !== scope()) return this.drop(id, row);
    // If its debounce already elapsed during the PUT, send the latest intent now.
    if (!row.timer) void this.flush(id, row);
  }
}

const carts = new WeakMap<QueryClient, QuantityEdits>();
export function quantityEditsFor(client: QueryClient) {
  let edits = carts.get(client);
  if (!edits) { edits = new QuantityEdits(); carts.set(client, edits); }
  return edits;
}

export function useQuantityEdits() {
  const edits = quantityEditsFor(useQueryClient());
  useSyncExternalStore(edits.subscribe, edits.snapshot, () => 0);
  return edits;
}
