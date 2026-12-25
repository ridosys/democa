"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  RefreshCw,
  PackageCheck,
  Truck,
  PackageOpen,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { translator } from "./labels";
import { nextDeliveryStep, deliverySteps } from "./delivery";
import { advanceDelivery } from "./courier-actions";

export function RefreshDeliveries({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) router.refresh();
    };
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return (
    <Button
      variant="outline"
      disabled={busy}
      onClick={() => start(() => router.refresh())}
    >
      <RefreshCw className={busy ? "animate-spin" : ""} />
      {translator(locale)("refresh")}
    </Button>
  );
}

export function DeliveryProgress({
  orderNumber,
  customer,
  total,
  due,
  accessKey,
  orderId,
  stage,
  staff,
  invoiced,
  locale,
}: {
  orderNumber: string;
  customer: string;
  total: string;
  due: string | null;
  accessKey: string;
  orderId: string;
  stage: string;
  staff: boolean;
  invoiced: boolean;
  locale: Locale;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [busy, start] = useTransition();
  const next = nextDeliveryStep(stage);
  const waiting = next === "DELIVERED" && !invoiced;
  const current = deliverySteps.findIndex((x) => x === stage);
  const [open, setOpen] = useState(false);
  function advance() {
    if (!next || busy || waiting) return;
    start(async () => {
      try {
        await advanceDelivery(accessKey, orderId, next, staff);
        toast.success(t(next));
      } catch {
        toast.error(t("retryDelivery"));
        router.refresh();
      } finally {
        setOpen(false);
      }
    });
  }
  return (
    <div className="space-y-4">
      <ol className="flex">
        {deliverySteps.map((step, i) => {
          const Icon =
            i < current ? Check : [PackageOpen, Truck, PackageCheck][i];
          return (
            <li
              key={step}
              aria-current={stage === step ? "step" : undefined}
              className="relative flex flex-1 flex-col items-center gap-1.5 text-center text-xs font-medium"
            >
              {i > 0 && (
                <span
                  className={
                    "absolute top-4 end-1/2 h-0.5 w-full " +
                    (i <= current ? "bg-primary" : "bg-border")
                  }
                />
              )}
              <span
                className={
                  "relative z-10 grid size-8 place-items-center rounded-full ring-4 ring-card " +
                  (i <= current
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground")
                }
              >
                <Icon size={16} />
              </span>
              <span
                className={
                  i <= current
                    ? "font-bold text-primary"
                    : "text-muted-foreground"
                }
              >
                {t(step)}
              </span>
            </li>
          );
        })}
      </ol>
      {waiting && (
        <p className="text-sm text-muted-foreground">{t("waitingInvoice")}</p>
      )}
      {next === "DELIVERED" ? (
        <AlertDialog
          open={open}
          onOpenChange={(value) => {
            if (!busy) setOpen(value);
          }}
        >
          <AlertDialogTrigger
            render={
              <Button
                disabled={busy || waiting}
                className="h-11 w-full rounded-xl"
              />
            }
          >
            <PackageCheck />
            {t("finishDelivery")}
          </AlertDialogTrigger>
          <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl p-5 shadow-xl">
            <div className="flex flex-col items-center gap-2 text-center">
              <span className="rounded-2xl bg-primary/10 p-3 text-primary">
                <PackageCheck size={28} />
              </span>
              <AlertDialogTitle className="text-lg font-bold">
                {t("finishDelivery")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("confirmDelivery")}
              </AlertDialogDescription>
            </div>
            <div className="space-y-2 rounded-xl bg-muted/60 p-3 text-sm">
              <p className="font-semibold">{customer}</p>
              <bdi dir="ltr" className="text-xs text-muted-foreground">
                {orderNumber}
              </bdi>
              <p className="flex flex-wrap justify-between gap-1 border-t pt-2 font-bold">
                {t("deliveryTotal")}
                <bdi dir="ltr">{total}</bdi>
              </p>
              {due && (
                <p className="flex flex-wrap justify-between gap-1">
                  {t("invoiceDue")}
                  <bdi dir="ltr">{due}</bdi>
                </p>
              )}
            </div>
            <p className="text-center text-xs text-muted-foreground">
              {t("deliveryOnly")}
            </p>
            <div className="flex gap-2">
              <AlertDialogCancel disabled={busy} className="flex-1">
                {t("deliveryCancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={busy}
                aria-busy={busy}
                className="flex-auto whitespace-normal"
                onClick={advance}
              >
                {t("finishDelivery")}
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        next && (
          <Button
            className="h-11 w-full rounded-xl"
            disabled={busy}
            onClick={advance}
          >
            {next === "PREPARING" ? <PackageOpen /> : <Truck />}
            {t(next === "PREPARING" ? "startPreparing" : "startShipping")}
          </Button>
        )
      )}
    </div>
  );
}
