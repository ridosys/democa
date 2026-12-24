"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/locale-provider";
import { toast } from "sonner";
import { labels, type Key } from "./labels";

export type ChequeAlert = {
  id: string;
  kind: Key;
  chequeId: string;
  target: string;
  remaining: number | null;
  cheque: {
    reference: string;
    number: string;
    party: string;
    amount: string;
    currency: string;
  };
};

export function useChequeAlerts(
  adminId: string,
  enabled: boolean,
  panelOpen: boolean,
) {
  const [feed, setFeed] = useState<ChequeAlert[]>([]);
  const { locale } = useLocale(),
    router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController(),
      key = "cheques:seenIds:" + adminId,
      t = labels(locale);
    let latest = 0;
    async function check() {
      if (document.hidden) return;
      const request = ++latest;
      try {
        const response = await fetch("/api/cheques/alerts", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (request !== latest || controller.signal.aborted) return;
        if (!response.ok) {
          if (response.status === 403 || response.status === 401) setFeed([]);
          return;
        }
        const alerts: ChequeAlert[] = await response.json();
        if (request !== latest || controller.signal.aborted) return;
        setFeed(alerts);
        const seen = new Set<string>(
          JSON.parse(localStorage.getItem(key) ?? "[]"),
        );
        const hidden = new Set<string>(
          JSON.parse(
            localStorage.getItem("alerts:dismissed:" + adminId) ?? "[]",
          ),
        );
        const fresh = alerts.filter(
          (a) => !seen.has(a.id) && !hidden.has(a.id),
        );
        localStorage.setItem(key, JSON.stringify(alerts.map((a) => a.id)));
        if (!fresh.length || panelOpen) return;
        toast(t.title, {
          description: Array.from(new Set(fresh.map((a) => t[a.kind]))).join(
            " · ",
          ),
          action: {
            label: t.alerts,
            onClick: () =>
              router.push(
                "/dashboard/cheques" +
                  (fresh.length === 1 ? "/" + fresh[0].chequeId : ""),
              ),
          },
        });
      } catch {
        /* A failed poll leaves the cursor unchanged for the next interval. */
      }
    }
    void check();
    window.addEventListener("cheques:changed", check);
    const timer = setInterval(check, 120000);
    return () => {
      window.removeEventListener("cheques:changed", check);
      controller.abort();
      clearInterval(timer);
    };
  }, [adminId, enabled, locale, router, panelOpen]);
  return enabled ? feed : [];
}
