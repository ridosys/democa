"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useT } from "@/i18n/locale-provider";
import { beginActivity } from "@/hooks/activity";
import { useActivityVisible } from "@/hooks/use-activity";

export function ActivityIndicator() {
  const active = useActivityVisible();
  const t = useT();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const committed = useRef("");
  const indicator = useRef<HTMLDivElement>(null);
  const finish = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    finish.current?.();
    committed.current = pathname + "?" + query;
    const shop = document.querySelector(".shop-shell");
    if (indicator.current)
      indicator.current.style.color = shop
        ? getComputedStyle(shop).getPropertyValue("--shop-action")
        : "";
  }, [pathname, query]);

  useEffect(() => {
    function stop() {
      finish.current?.();
    }
    function start(href: string) {
      const target = new URL(href, location.href);
      if (target.origin !== location.origin) return;
      stop();
      if (
        target.pathname + "?" + target.searchParams.toString() ===
        committed.current
      )
        return;
      const release = beginActivity();
      // Cancelled navigations may never commit a new route.
      const timeout = setTimeout(stop, 30000);
      finish.current = () => {
        clearTimeout(timeout);
        release();
        finish.current = undefined;
      };
    }
    function navigate(event: Event) {
      start((event as CustomEvent<string>).detail);
    }
    function follow(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element && event.target.closest("a[href]");
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.hasAttribute("download") ||
        (link.target && link.target !== "_self")
      )
        return;
      start(link.href);
    }
    window.addEventListener("app:navigation", navigate);
    window.addEventListener("click", follow);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", stop);
    return () => {
      stop();
      window.removeEventListener("app:navigation", navigate);
      window.removeEventListener("click", follow);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", stop);
    };
  }, []);

  return (
    <div
      ref={indicator}
      role="status"
      aria-live="polite"
      className="app-activity"
      data-active={active}
    >
      {active && <span>{t.common.loading}</span>}
    </div>
  );
}
