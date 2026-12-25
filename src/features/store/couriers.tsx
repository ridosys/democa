"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Copy, Share2, RefreshCw, Bike, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { useConfirmation } from "@/components/shared/confirmation";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { useLocale } from "@/i18n/locale-provider";
import type { Locale } from "@/i18n/config";
import { CourierPicker } from "./courier-picker";
import { translator } from "./labels";

import {
  assignStaffCourier,
  assignCourier,
  rotateCourier,
  saveCourier,
} from "./courier-actions";

type Contact = { id: string; name: string; phone: string };
type Courier = Contact & {
  email: string | null;
  address: string | null;
  notes: string | null;
  accessKey: string;
};

function Profile({ courier, locale }: { courier?: Courier; locale: Locale }) {
  const t = translator(locale);
  const [busy, start] = useTransition();
  const ask = useConfirmation();
  const [showLink, setShowLink] = useState(false);
  const [editing, edit] = useState(false);
  const link = () =>
    new URL("/courier/" + courier!.accessKey, window.location.origin).href;
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        {courier && (
          <>
            <Bike className="text-primary" />
            <div className="me-auto">
              <strong>{courier.name}</strong>
              <div dir="ltr" className="text-sm text-muted-foreground">
                {courier.phone}
              </div>
            </div>
            <Button
              variant="outline"
              disabled={busy}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link());
                  toast.success(t("copied"));
                } catch {
                  setShowLink(true);
                }
              }}
            >
              <Copy />
              {t("copyLink")}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={async () => {
                if (!navigator.share) {
                  setShowLink(true);
                  return;
                }
                try {
                  await navigator.share({
                    title: t("deliveries"),
                    url: link(),
                  });
                } catch (error) {
                  if (!(error instanceof Error && error.name === "AbortError"))
                    setShowLink(true);
                }
              }}
            >
              <Share2 />
              {t("shareLink")}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={async () => {
                if (
                  !(await ask({
                    title: t("newLink"),
                    description: courier.name + " · " + t("replaceLink"),
                    confirmLabel: t("newLink"),
                    icon: "refresh",
                  }))
                )
                  return;
                start(async () => {
                  try {
                    await rotateCourier(courier.id);
                    toast.success(t("savedCourier"));
                  } catch {
                    toast.error(t("invalid"));
                  }
                });
              }}
            >
              <RefreshCw />
              {t("newLink")}
            </Button>
            <Dialog open={showLink} onOpenChange={setShowLink}>
              <DialogContent className="rounded-2xl p-5 shadow-xl">
                <div className="flex flex-col items-center gap-2 text-center">
                  <span className="rounded-xl bg-primary/10 p-3 text-primary">
                    <Copy size={22} />
                  </span>
                  <DialogTitle>
                    {t("copyLink")} · {courier.name}
                  </DialogTitle>
                  <DialogDescription>{t("manualCopy")}</DialogDescription>
                </div>
                {showLink && (
                  <textarea
                    dir="ltr"
                    aria-label={t("copyLink")}
                    className="w-full resize-none rounded-xl border bg-muted p-3 font-mono text-sm focus-visible:outline-primary"
                    rows={3}
                    readOnly
                    value={link()}
                    onFocus={(e) => e.currentTarget.select()}
                    onMouseDown={(e) => {
                      // Keep a primary click from collapsing the selected link.
                      if (e.button === 0) e.preventDefault();
                    }}
                    onClick={(e) => e.currentTarget.select()}
                  />
                )}
                <Button onClick={() => setShowLink(false)}>{t("close")}</Button>
              </DialogContent>
            </Dialog>
          </>
        )}
        <Button
          variant={courier ? "outline" : "default"}
          aria-expanded={editing}
          onClick={() => edit(!editing)}
        >
          {courier ? (
            <>
              <Pencil />
              {t("edit")}
            </>
          ) : (
            <>
              <Plus />
              {t("addCourier")}
            </>
          )}
        </Button>
      </div>
      {editing && (
        <form
          className="mt-4 grid gap-4 text-sm sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            start(async () => {
              try {
                await saveCourier(courier?.id ?? null, data);
                edit(false);
                toast.success(t("savedCourier"));
              } catch {
                toast.error(t("invalid"));
              }
            });
          }}
        >
          {(["name", "phone", "email", "address", "notes"] as const).map(
            (k) => (
              <label key={k} className="grid gap-1">
                {t(k)}
                {k === "name" || k === "phone" ? " *" : ""}
                <Input
                  name={k}
                  required={k === "name" || k === "phone"}
                  defaultValue={courier?.[k] ?? ""}
                  type={
                    k === "phone" ? "tel" : k === "email" ? "email" : "text"
                  }
                  dir={k === "phone" || k === "email" ? "ltr" : "auto"}
                />
              </label>
            ),
          )}
          <Button
            type="submit"
            disabled={busy}
            className="self-end justify-self-start"
          >
            {t("save")}
          </Button>
        </form>
      )}
    </section>
  );
}
export function CourierList({
  couriers,
  showHeader = false,
}: {
  couriers: Courier[];
  showHeader?: boolean;
}) {
  const { locale, t } = useLocale();
  return (
    <div className="space-y-4">
      {showHeader && <PageHeader icon={Bike} title={t.admin.couriers} />}
      <Profile locale={locale} />
      {couriers.map((c) => (
        <Profile key={c.id} courier={c} locale={locale} />
      ))}
    </div>
  );
}

export function Assignment({
  staff = false,
  stage,
  orderId,
  current,
  pending,
  couriers,
  locale,
}: {
  staff?: boolean;
  stage?: string;
  orderId: string;
  current: string | null;
  pending: boolean;
  couriers: Contact[];
  locale: Locale;
}) {
  const t = translator(locale);
  const [busy, start] = useTransition();
  const [choice, set] = useState(current ?? "");
  const ask = useConfirmation();
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/40 p-3 text-sm">
      <div className="me-auto flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Bike size={21} />
        </span>
        <div>
          <div className="font-semibold">{t("courier")}</div>
          <div className="text-xs text-muted-foreground">
            {couriers.find((c) => c.id === current)?.name ?? t("unassigned")}
            {stage && current && " · " + t(stage)}
          </div>
        </div>
      </div>
      {!couriers.length ? (
        <Link
          className={buttonVariants({ variant: "outline", size: "sm" })}
          href="/dashboard/couriers"
        >
          <Plus />
          {t("addCourier")}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-wrap items-center gap-2 @max-lg:w-full @max-lg:[&>button]:grow">
          <div className="min-w-0 max-w-full w-60 flex-auto">
            <CourierPicker
              locale={locale}
              couriers={couriers}
              value={choice}
              onChange={set}
              disabled={busy}
            />
          </div>
          <Button
            size="sm"
            disabled={busy || choice === (current ?? "")}
            onClick={async () => {
              if (
                pending &&
                !(await ask({
                  title: t("confirmAssign"),
                  description: t("confirm"),
                }))
              )
                return;
              start(async () => {
                try {
                  if (staff)
                    await assignStaffCourier(orderId, choice || null, current);
                  else {
                    await assignCourier(orderId, choice || null, current);
                    window.dispatchEvent(new Event("store:orders-changed"));
                  }
                  toast.success(t("savedCourier"));
                } catch {
                  toast.error(t("retryDelivery"));
                }
              });
            }}
          >
            {t(pending ? "confirmAssign" : "assign")}
          </Button>
        </div>
      )}
    </div>
  );
}
