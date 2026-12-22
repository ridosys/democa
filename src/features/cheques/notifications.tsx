"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/locale-provider";
import { toast } from "sonner";
import { labels, type Key } from "./labels";

export function ChequeNotifications({ adminId }: { adminId: string }) {
  const { locale } = useLocale(),
    router = useRouter();
  useEffect(() => {
    const controller = new AbortController(),
      key = "cheques:seen:" + adminId,
      t = labels(locale);
    async function check() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/cheques/alerts", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const alerts: { id: string; kind: Key; chequeId: string }[] =
          await response.json();
        if (!alerts.length || controller.signal.aborted) return;
        const seen = localStorage.getItem(key);
        const index = alerts.findIndex((a) => a.id === seen);
        if (index === 0) return;
        const fresh = index === -1 ? alerts : alerts.slice(0, index);
        localStorage.setItem(key, fresh[0].id);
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
    const timer = setInterval(check, 120000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [adminId, locale, router]);
  return null;
}
