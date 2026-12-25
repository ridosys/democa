"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ShoppingBag, X } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/i18n/locale-provider";
import { translator } from "./labels";
import { orderChanges, type OrderSnapshot } from "./order-alerts";

const orders = "/dashboard/ecommerce/orders";
export const pendingOrdersUrl = orders + "?pending=1";
const OrderContext = createContext<OrderSnapshot | null>(null);
export function useOrderCounts() {
  const snapshot = useContext(OrderContext);
  return {
    onlineOrders: snapshot?.numbers.length ?? 0,
    totalPending: snapshot?.totalPending,
  };
}

export function PendingOnlineTotal({ initial }: { initial: number }) {
  const snapshot = useContext(OrderContext);
  const { locale } = useLocale();
  return (
    <Link href={pendingOrdersUrl} className="hover:underline">
      {(snapshot?.numbers.length ?? initial).toLocaleString(locale)}
    </Link>
  );
}

export function PendingOnlineBadge() {
  const { onlineOrders } = useOrderCounts();
  const { locale } = useLocale();
  if (!onlineOrders) return null;
  const label = translator(locale)("pendingOnline");
  return (
    <span
      data-online-orders={onlineOrders}
      title={label}
      aria-label={label + " " + onlineOrders}
      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white tabular-nums"
    >
      {onlineOrders.toLocaleString(locale)}
    </span>
  );
}

export function OrderNotifications({
  children,
  adminId,
}: {
  children: ReactNode;
  adminId: string | null;
}) {
  const [snapshot, setSnapshot] = useState<OrderSnapshot | null>(null);
  const { locale } = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!adminId) return;
    const t = translator(locale);
    const key = "pending-online:" + adminId;
    let previous: string[] | null = null;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "null");
      if (Array.isArray(saved) && saved.every((n) => typeof n === "string"))
        previous = saved;
    } catch {}
    let stopped = false;
    let request: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let delay = 10000;
    function alert(id: string, label: string, detail: string, href: string) {
      toast.custom(
        () => (
          <div
            dir={locale === "ar" ? "rtl" : "ltr"}
            className="w-full rounded-2xl border bg-card p-4 text-start text-card-foreground shadow-lg"
          >
            <div className="flex items-start gap-3">
              <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <ShoppingBag size={22} aria-hidden="true" />
                <span className="absolute -end-0.5 -top-0.5 size-3 rounded-full border-2 border-card bg-emerald-500" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold leading-5">{label}</p>
                <bdi dir="ltr" className="mt-1 inline-block break-all text-xs font-medium tracking-wide text-muted-foreground">
                  {detail}
                </bdi>
              </div>
              <button
                type="button"
                aria-label={t("close")}
                onClick={() => toast.dismiss(id)}
                className="-me-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X size={17} />
              </button>
            </div>
            <Link
              href={href}
              className="mt-3 flex min-h-9 items-center justify-center gap-2 rounded-xl bg-button px-3 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              onClick={() => toast.dismiss(id)}
            >
              {t("viewOrders")}
              <ArrowRight size={16} className="rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>
        ),
        { id, duration: 12000, className: "w-full" },
      );
    }
    async function check() {
      clearTimeout(timer);
      if (stopped || document.hidden) return;
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 20000);
      try {
        const response = await fetch("/api/ecommerce/order-alerts", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (stopped || request !== controller) return;
        if (response.status === 401 || response.status === 403) {
          setSnapshot(null);
          for (const number of previous ?? []) toast.dismiss("web:" + number);
          toast.dismiss("web:summary");
          stopped = true;
          return;
        }
        if (!response.ok) throw Error();
        const next: OrderSnapshot = await response.json();
        if (stopped || request !== controller) return;
        const { arrivals, resolved } = orderChanges(
          previous ?? [],
          next.numbers,
        );
        for (const number of resolved) toast.dismiss("web:" + number);
        if (resolved.length) toast.dismiss("web:summary");
        if (previous === null && arrivals.length > 1) {
          alert(
            "web:summary",
            t("pendingOnline"),
            arrivals.length.toLocaleString(locale),
            pendingOrdersUrl,
          );
        } else {
          for (const number of arrivals) {
            alert(
              "web:" + number,
              t(previous === null ? "pendingOnline" : "newOnlineOrder"),
              number,
              orders + "?q=" + encodeURIComponent(number),
            );
          }
        }
        if (
          previous !== null &&
          (arrivals.length || resolved.length) &&
          pathname === orders &&
          !document.querySelector('[role="dialog"],[role="alertdialog"]')
        )
          router.refresh();
        previous = next.numbers;
        try {
          sessionStorage.setItem(key, JSON.stringify(previous));
        } catch {}
        setSnapshot((old) =>
          old &&
          !arrivals.length &&
          !resolved.length &&
          old.totalPending === next.totalPending
            ? old
            : next,
        );
        delay = 10000;
      } catch {
        if (request === controller) delay = Math.min(delay * 2, 60000);
      } finally {
        clearTimeout(timeout);
        if (!stopped && request === controller && !document.hidden)
          timer = setTimeout(check, delay);
      }
    }
    void check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    window.addEventListener("store:orders-changed", check);
    return () => {
      stopped = true;
      clearTimeout(timer);
      request?.abort();
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      window.removeEventListener("store:orders-changed", check);
    };
  }, [adminId, locale, pathname, router]);
  return (
    <OrderContext.Provider value={adminId ? snapshot : null}>
      {children}
    </OrderContext.Provider>
  );
}
