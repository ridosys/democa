import { LocaleSwitcher } from "@/components/shared/locale-switcher";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Bike, Phone, MapPin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { hasFeature } from "@/lib/features";
import { getLocale } from "@/i18n/server";
import { translator } from "@/features/store/labels";
import {
  DeliveryProgress,
  RefreshDeliveries,
} from "@/features/store/delivery-progress";

export const dynamic = "force-dynamic";
export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Deliveries({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (!z.uuid().safeParse(key).success) notFound();
  const online = await hasFeature("ECOMMERCE");
  const locale = await getLocale();
  const t = translator(locale);
  const orderFields = {
    orderNumber: true,
    total: true,
    invoice: { select: { total: true, paidAmount: true } },
    customerName: true,
    customerPhone: true,
    items: {
      select: {
        id: true,
        quantity: true,
        price: true,
        onlineName: true,
        product: { select: { name: true } },
        options: { select: { optionName: true } },
      },
    },
  } as const;
  const courier = await prisma.courier.findUnique({
    where: { accessKey: key },
    select: {
      name: true,
      staffDeliveries: {
        where: {
          stage: { in: ["CONFIRMED", "PREPARING", "SHIPPED"] },
          order: {
            source: "STAFF",
            type: "RETAIL",
            status: { not: "CANCELLED" },
          },
        },
        orderBy: { order: { createdAt: "asc" } },
        select: {
          orderId: true,
          stage: true,
          order: {
            select: {
              ...orderFields,

              customer: { select: { address: true } },
            },
          },
        },
      },
      orders: {
        where: online
          ? {
              stage: { in: ["CONFIRMED", "PREPARING", "SHIPPED"] },
              address: { path: ["delivery"], equals: "delivery" },
              releasedAt: null,
            }
          : { orderId: { in: [] } },
        orderBy: { order: { createdAt: "asc" } },
        select: {
          orderId: true,
          stage: true,
          address: true,
          consumedAt: true,
          shipping: true,
          discount: true,
          payment: true,
          order: {
            select: orderFields,
          },
        },
      },
    },
  });
  if (!courier) notFound();
  const deliveries = [
    ...courier.staffDeliveries.map((w) => ({
      ...w,
      staff: true,
      shipping: null,
      discount: null,
      payment: null,
      invoiced: !!w.order.invoice,
      address: { address: w.order.customer?.address || "" },
    })),
    ...courier.orders.map((w) => ({
      ...w,
      staff: false,
      invoiced: !!w.consumedAt,
    })),
  ];
  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <header className="flex flex-wrap items-center gap-3 py-3">
        <span className="rounded-2xl bg-primary/10 p-3 text-primary">
          <Bike size={26} />
        </span>
        <div className="me-auto">
          <h1 className="text-xl font-semibold">
            {t("deliveries")}{" "}
            <span className="inline-block rounded-full bg-primary px-2 py-0.5 text-sm text-primary-foreground">
              {deliveries.length}
            </span>
          </h1>
          <span className="text-sm text-muted-foreground">{courier.name}</span>
        </div>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <LocaleSwitcher className="h-10" />
          <RefreshDeliveries locale={locale} />
        </div>
      </header>
      {!deliveries.length && (
        <p className="rounded-xl border p-6 text-center">{t("noOrders")}</p>
      )}
      {deliveries.map(({ order: o, ...w }) => {
        const a = w.address as Record<string, string>;
        const address = [a.address, a.extra, a.city, a.region, a.postal]
          .filter(Boolean)
          .join(", ");
        const total = o.total.toFixed(2) + " MAD";
        const balance = o.invoice?.total.minus(o.invoice.paidAmount);
        const due = balance
          ? (balance.gt(0) ? balance.toFixed(2) : "0.00") + " MAD"
          : null;
        return (
          <article
            key={w.orderId}
            className="overflow-hidden rounded-2xl border bg-card shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-3">
              <div>
                <p className="text-xs text-muted-foreground">
                  {t("deliveryNumber")}
                </p>
                <h2 className="mt-1 text-sm font-bold">
                  <bdi dir="ltr">{o.orderNumber}</bdi>
                </h2>
              </div>
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                {t(w.stage)}
              </span>
            </div>
            <div className="space-y-4 p-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="break-words text-lg">
                    {o.customerName}
                  </strong>
                  {o.customerPhone && (
                    <a
                      href={"tel:" + o.customerPhone}
                      className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold text-primary"
                    >
                      <Phone size={16} />
                      <bdi dir="ltr">{o.customerPhone}</bdi>
                    </a>
                  )}
                </div>
                {address && (
                  <p className="flex items-start gap-2 text-sm text-muted-foreground">
                    <MapPin size={17} className="mt-0.5 shrink-0" />
                    {address}
                  </p>
                )}
                {a.instructions && (
                  <p className="rounded-lg bg-muted p-2 text-sm">
                    {a.instructions}
                  </p>
                )}
              </div>
              <ul className="divide-y border-y text-sm">
                {o.items.map((i) => (
                  <li
                    key={i.id}
                    className="flex items-center justify-between gap-2 py-3"
                  >
                    <div className="min-w-0 break-words">
                      <p className="font-medium">
                        {i.onlineName || i.product.name}
                      </p>
                      {i.options.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {i.options.map((x) => x.optionName).join(" · ")}
                        </p>
                      )}
                      <bdi dir="ltr" className="text-xs text-muted-foreground">
                        {i.quantity.toString()} × {i.price.toFixed(2)} MAD
                      </bdi>
                    </div>
                    <bdi
                      className="shrink-0 font-semibold tabular-nums"
                      dir="ltr"
                    >
                      {i.price.mul(i.quantity).toFixed(2)} MAD
                    </bdi>
                  </li>
                ))}
              </ul>
              <div className="space-y-2 rounded-xl bg-primary/5 p-3 text-sm">
                {w.shipping?.gt(0) && (
                  <p className="flex justify-between">
                    {t("shipping")}
                    <bdi dir="ltr">{w.shipping.toFixed(2)} MAD</bdi>
                  </p>
                )}
                {w.discount?.gt(0) && (
                  <p className="flex justify-between">
                    {t("discount")}
                    <bdi dir="ltr">−{w.discount.toFixed(2)} MAD</bdi>
                  </p>
                )}
                <p className="flex flex-wrap items-center justify-between gap-1 font-bold text-primary">
                  {t("deliveryTotal")}
                  <bdi dir="ltr" className="text-xl tabular-nums">
                    {total}
                  </bdi>
                </p>
                {due && (
                  <p className="flex flex-wrap justify-between gap-1 border-t pt-2">
                    {t("invoiceDue")}
                    <bdi className="font-semibold" dir="ltr">
                      {due}
                    </bdi>
                  </p>
                )}
                {w.payment && (
                  <p className="text-xs text-muted-foreground">
                    {t(w.payment)}
                  </p>
                )}
              </div>
              <DeliveryProgress
                orderNumber={o.orderNumber}
                customer={o.customerName}
                total={total}
                due={due}
                accessKey={key}
                orderId={w.orderId}
                stage={w.stage}
                staff={w.staff}
                invoiced={w.invoiced}
                locale={locale}
              />
            </div>
          </article>
        );
      })}
    </main>
  );
}
