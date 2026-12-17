"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatApiError } from "@/app/lib/api";
import { fetchResource, isCacheableResource, isResourceSessionChanging, peekResource, subscribeResourceInvalidation } from "@/app/lib/resourceCache";

type ResourceState<T> = { path: string | null; data: T | null; loading: boolean; error: string; refreshError: string };
function initialState<T>(path: string | null, initial?: T | null): ResourceState<T> {
  const data = initial ?? peekResource<T>(path);
  return { path, data, loading: Boolean(path && data === null), error: "", refreshError: "" };
}
function accessDenied(error: unknown) {
  return [401, 403, 404].includes((error as { status?: number } | null)?.status ?? 0);
}

export function useApiResource<T>(path: string | null, initial?: T | null) {
  // A public server render can satisfy this mount. Never share its data with
  // other requests or restore it after a path change or session invalidation.
  const seededPath = useRef(initial == null ? null : path);
  const [state, setState] = useState<ResourceState<T>>(() => initialState(path, initial));
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    if (!path || isResourceSessionChanging()) return;
    const id = ++requestId.current;
    setState((previous) => ({ path, data: previous.path === path ? previous.data : peekResource<T>(path),
      loading: !(previous.path === path && previous.data !== null), error: "", refreshError: "" }));
    try {
      const data = await fetchResource(path, () => api<T>(path), true);
      if (requestId.current === id) setState({ path, data, loading: false, error: "", refreshError: "" });
    } catch (failure) {
      if (requestId.current === id) setState((previous) => {
        const keepContent = previous.path === path && previous.data !== null && !accessDenied(failure);
        return { path, data: keepContent ? previous.data : null, loading: false,
          error: keepContent ? "" : formatApiError(failure), refreshError: keepContent ? formatApiError(failure) : "" };
      });
    }
  }, [path]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!active) return;
      const id = ++requestId.current;
      const cached = peekResource<T>(path);
      setState((previous) => {
        const data = cached ?? (previous.path === path ? previous.data : null);
        return { path, data, loading: Boolean(path && data === null), error: "", refreshError: "" };
      });
      if (!path || isResourceSessionChanging()) return;
      try {
        const data = await fetchResource(path, () => api<T>(path));
        if (active && requestId.current === id) setState({ path, data, loading: false, error: "", refreshError: "" });
      } catch (failure) {
        if (active && requestId.current === id) {
          setState((previous) => {
            const keepContent = previous.path === path && previous.data !== null && !accessDenied(failure);
            return { path, data: keepContent ? previous.data : null, loading: false,
              error: keepContent ? "" : formatApiError(failure), refreshError: keepContent ? formatApiError(failure) : "" };
          });
        }
      }
    }
    const unsubscribe = path ? subscribeResourceInvalidation(path, (paused) => {
      seededPath.current = null;
      requestId.current += 1;
      setState({ path, data: null, loading: true, error: "", refreshError: "" });
      if (!paused) void Promise.resolve().then(load);
    }) : () => {};
    if (seededPath.current !== path) {
      seededPath.current = null;
      void Promise.resolve().then(load);
    }
    const revalidate = () => {
      if (path && isCacheableResource(path) && !document.hidden && !isResourceSessionChanging()) void load();
    };
    window.addEventListener("focus", revalidate);
    document.addEventListener("visibilitychange", revalidate);
    return () => {
      active = false; requestId.current += 1; unsubscribe();
      window.removeEventListener("focus", revalidate);
      document.removeEventListener("visibilitychange", revalidate);
    };
  }, [path]);

  const setData = useCallback((value: T | null | ((previous: T | null) => T | null)) => {
    setState((previous) => ({ ...previous, path, data: typeof value === "function"
      ? (value as (previous: T | null) => T | null)(previous.data) : value }));
  }, [path]);
  const current = state.path === path ? state : initialState<T>(path);
  return { data: current.data, loading: current.loading, error: current.error, refreshError: current.refreshError, reload, setData };
}
