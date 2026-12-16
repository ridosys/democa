"use client";

import {
  useEffect,
  useSyncExternalStore,
  useTransition as useReactTransition,
} from "react";
import { beginActivity, subscribeActivity, hasActivity } from "./activity";

export function useActivity(pending: boolean) {
  useEffect(() => {
    if (pending) return beginActivity();
  }, [pending]);
}

// Keep React's scheduler and return value intact, including async transitions.
export function useTransition(): ReturnType<typeof useReactTransition> {
  const transition = useReactTransition();
  useActivity(transition[0]);
  return transition;
}

export function useActivityVisible() {
  return useSyncExternalStore(subscribeActivity, hasActivity, () => false);
}
