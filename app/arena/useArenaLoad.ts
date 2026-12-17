"use client";

import { useEffect } from "react";

// Cancel in-flight reads when leaving a screen or changing accounts.
// Mutations are started by explicit user actions and are never cancelled here.
export function useArenaLoad(load: (signal: AbortSignal) => Promise<void>, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [enabled, load]);
}
