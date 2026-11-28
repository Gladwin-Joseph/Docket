"use client";
import * as React from "react";

const noop = () => () => {};

/** True after hydration, false during server render. No effect needed. */
export function useIsClient() {
  return React.useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
