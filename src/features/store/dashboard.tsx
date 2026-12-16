import Link from "next/link";
import Form from "next/form";
import { EditOnlineProducts, OnlinePayment } from "./order-changes";
import { PaymentHistory } from "@/features/invoices/components/payment-history";
import { PendingOnlineBadge, PendingOnlineTotal } from "./order-notifications";
import { orderFilter } from "./order-search";
import { notFound, redirect } from "next/navigation";
import {
  Store,
  Paintbrush,
  House,
  Package,
  ShoppingCart,
  Menu,
  Truck,
  Wallet,
  TicketPercent,
  Files,
  Search,
  Settings,
  ExternalLink,
  Eye,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess, getEffectivePermissions } from "@/lib/permissions";
import { auth } from "@/lib/auth";
import { requireFeature } from "@/lib/features";
import { getLocale, getDictionary } from "@/i18n/server";
import { getSystemSettings } from "@/features/settings/queries";
import { Card } from "@/components/ui/card";
import {
  listingContent,
  config,
  initial,
  tabs,
  path,
  type Tab,
  local,
} from "./config";
import { translator } from "./labels";
import { bestIds, catalog, visible } from "./service";
import { Editor } from "./editor";
import { Listings, Coupons, OrderTools, OrderDetails } from "./management";
import { transitions, expire } from "./transactions";
import type { PermissionKey } from "@/lib/permission-modules";
import type { Prisma } from "@/generated/prisma/client";

const icons = [
  Store,
  Paintbrush,
  House,
  Package,
  ShoppingCart,
  Menu,
  Truck,
  Wallet,
  TicketPercent,
  Files,
  Search,
  Settings,
];
export function allowed(tab: Tab, can: (p: PermissionKey) => boolean) {
  if (!can("ECOMMERCE_VIEW")) return false;
  if (tab === "overview") return true;
  if (tab === "orders") return can("ORDERS_VIEW");
  if (!can("ECOMMERCE_MANAGE")) return false;
  if (tab === "products" || tab === "discounts")
    return can("PRODUCTS_VIEW") && can("PRODUCTS_MANAGE");
  return true;
}
type Props = {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{
    q?: string;
    page?: string;
    coupon?: string;
    pending?: string;
  }>;
};
export default async function StoreDashboard({ params, searchParams }: Props) {
  await requireFeature("ECOMMERCE");
  await requirePageAccess("ECOMMERCE_VIEW");
  const { section = [] } = await params;
  const tab = tabs.find((x) => x === (section[0] || "overview"));
  if (!tab || section.length > 1) notFound();
  const session = await auth();
  if (!session?.user) redirect("/login");
  const [permissions, locale, dictionary, settings, row] = await Promise.all([
    getEffectivePermissions(session.user.id),
    getLocale(),
    getDictionary(),
    getSystemSettings(),
    prisma.store.findUnique({ where: { id: "main" } }),
  ]);
  const can = (p: PermissionKey) =>
    permissions === "full" || permissions.has(p);
  if (!allowed(tab, can)) redirect("/dashboard/access-denied");
  const t = translator(locale),
    draft = row ? config.parse(row.draft) : initial(settings.appName),
    published = !!row?.published;
  const paramsQuery = await searchParams,
    page = Math.max(
      1,
      Math.min(100000, Math.floor(+String(paramsQuery.page) || 1)),
    ),
    q = String(paramsQuery.q || "")
      .trim()
      .slice(0, 120);
  const coupon =
    tab === "orders"
      ? String(paramsQuery.coupon || "")
          .trim()
          .toUpperCase()
          .slice(0, 40)
      : "";
  const pendingOnly = tab === "orders" && paramsQuery.pending === "1";
  const filter =
    (coupon ? "&coupon=" + encodeURIComponent(coupon) : "") +
    (pendingOnly ? "&pending=1" : "");
  const when = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Casablanca",
  });
  const skip = (page - 1) * 30;
  function pager(more: boolean) {
    return (
      <div className="flex items-center justify-between gap-3 p-2">
        {page > 1 && (
          <Link
            href={
              "?page=" + (page - 1) + "&q=" + encodeURIComponent(q) + filter
            }
          >
            {t("previous")}
          </Link>
        )}
        {more && (
          <Link
            href={
              "?page=" + (page + 1) + "&q=" + encodeURIComponent(q) + filter
            }
          >
            {t("next")}
          </Link>
        )}
      </div>
    );
  }
  async function content(tab: Tab) {
    if (tab === "products") {
      const tier = row?.live ? config.parse(row.live).tier : draft.tier;
      const now = new Date();
      const products = await prisma.product.findMany({
        where: q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { sku: { contains: q, mode: "insensitive" } },
              ],
            }
          : {},
        orderBy: { id: "asc" },
        take: 31,
        skip,
        select: {
          name: true,
          slug: true,
          id: true,
          sku: true,
          status: true,
          quantity: true,
          price1: true,
          price2: true,
          price3: true,
          category: { select: { name: true } },
          images: {
            orderBy: { position: "asc" },
            take: 1,
            select: { secureUrl: true },
          },
          listing: true,
        },
      });
      return (
        <Card className="p-4">
          <Form
            action={path + "/products"}
            role="search"
            scroll={false}
            className="flex items-center gap-2"
          >
            <input
              key={q}
              type="search"
              defaultValue={q}
              name="q"
              aria-label={t("productSearch")}
              placeholder={t("productSearch")}
              className="min-w-0 flex-1 rounded-lg border px-3 py-2"
            />
            <button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">
              {t("search")}
            </button>
            {q && (
              <Link className="text-sm underline" href={path + "/products"}>
                {t("clear")}
              </Link>
            )}
          </Form>
          {!products.length ? (
            <p className="py-10 text-center text-muted-foreground">
              {t("empty")}
            </p>
          ) : (
            <Listings
              key={JSON.stringify([q, page])}
              rows={products.slice(0, 30).map((p) => {
                const r = p.listing;
                const content = r ? listingContent.parse(r.content) : null;
                return {
                  id: p.id,
                  title: p.name,
                  slug: p.slug,
                  sku: p.sku,
                  stock: p.quantity.toString(),
                  category: p.category.name,
                  image:
                    content?.gallery.find(Boolean) ||
                    p.images[0]?.secureUrl ||
                    "",
                  tier,
                  prices: {
                    price1: p.price1.toFixed(2),
                    price2: p.price2.toFixed(2),
                    price3: p.price3.toFixed(2),
                  },
                  state:
                    p.status !== "ACTIVE"
                      ? "inactive"
                      : !r?.visible
                        ? "offline"
                        : r.starts && r.starts > now
                          ? "scheduled"
                          : r.ends && r.ends <= now
                            ? "expired"
                            : "published",
                  listing: r && {
                    slug: r.slug,
                    visible: r.visible,
                    featured: r.featured,
                    price: r.price?.toFixed(2) ?? null,
                    compare: r.compare?.toFixed(2) ?? null,
                    starts: r.starts?.toISOString() ?? "",
                    ends: r.ends?.toISOString() ?? "",
                    content: content!,
                  },
                };
              })}
            />
          )}
          {pager(products.length > 30)}
        </Card>
      );
    }
    if (tab === "discounts") {
      const [rows, products, categories] = await Promise.all([
        prisma.storeCoupon.findMany({
          take: 31,
          skip,
          orderBy: { code: "asc" },
          include: {
            _count: { select: { orders: { where: { releasedAt: null } } } },
          },
        }),
        prisma.product.findMany({
          where: { listing: { isNot: null } },
          select: { id: true, name: true },
        }),
        prisma.category.findMany({ select: { id: true, name: true } }),
      ]);
      return (
        <Card className="p-4">
          <Coupons
            products={products}
            categories={categories}
            rows={rows.slice(0, 30).map(({ _count, ...r }) => ({
              ...r,
              ...(can("ORDERS_VIEW") ? { counted: _count.orders } : {}),
              value: Number(r.value),
              minimum: Number(r.minimum),
              starts: r.starts?.toISOString(),
              ends: r.ends?.toISOString(),
            }))}
          />
          {pager(rows.length > 30)}
        </Card>
      );
    }
    if (tab === "orders") {
      await expire();
      const rows = await prisma.webOrder.findMany({
        where: {
          ...(await orderFilter(q, coupon)),
          ...(pendingOnly
            ? {
                stage: "PENDING" as const,
                consumedAt: null,
                releasedAt: null,
                AND: [
                  { OR: [{ expires: null }, { expires: { gt: new Date() } }] },
                ],
              }
            : {}),
        },
        orderBy: [{ order: { createdAt: "desc" } }, { orderId: "desc" }],
        take: 31,
        skip,
        include: {
          coupon: { select: { code: true } },
          order: {
            include: {
              invoice: {
                select: {
                  id: true,
                  paymentStatus: true,
                  invoiceNumber: true,
                  payments:
                    can("INVOICES_VIEW") && can("INVOICES_MANAGE")
                      ? {
                          orderBy: { createdAt: "desc" },
                          select: {
                            id: true,
                            createdAt: true,
                            amount: true,
                            method: true,
                            note: true,
                          },
                        }
                      : false,
                  total: true,
                  paidAmount: true,
                },
              },
              items: {
                select: {
                  id: true,
                  onlineName: true,
                  productId: true,
                  quantity: true,
                  price: true,
                  options: {
                    select: {
                      optionId: true,
                      groupName: true,
                      optionName: true,
                      priceAdjustment: true,
                    },
                  },
                },
              },
            },
          },
        },
      });
      const manage = can("ECOMMERCE_MANAGE") && can("ORDERS_MANAGE");
      return (
        <div className="space-y-3">
          {pendingOnly && (
            <div className="flex items-center gap-3 font-medium">
              <h2>{t("pendingOnline")}</h2>
              <Link className="text-primary underline" href={path + "/orders"}>
                {t("all")}
              </Link>
            </div>
          )}
          {coupon && (
            <div className="flex flex-wrap gap-4 font-semibold">
              <h2>
                {t("usageHistory")} · <bdi>{coupon}</bdi>
              </h2>
              <Link className="text-primary underline" href={path + "/orders"}>
                {t("all")}
              </Link>
              {allowed("discounts", can) && (
                <Link
                  className="text-primary underline"
                  href={path + "/discounts"}
                >
                  {t("discounts")}
                </Link>
              )}
            </div>
          )}
          <Form
            action={path + "/orders"}
            scroll={false}
            role="search"
            className="flex items-center gap-2"
          >
            {pendingOnly && <input type="hidden" name="pending" value="1" />}
            {coupon && <input type="hidden" name="coupon" value={coupon} />}
            <input
              key={JSON.stringify([q, coupon])}
              type="search"
              name="q"
              maxLength={120}
              className="min-w-0 flex-1 rounded-md border bg-card px-3 py-2"
              defaultValue={q}
              aria-label={t("searchOrders")}
              placeholder={t("searchOrders")}
            />
            <button
              type="submit"
              className="rounded-md bg-primary px-4 py-2 text-primary-foreground"
            >
              {t("search")}
            </button>
            {q && (
              <Link
                scroll={false}
                href={path + "/orders" + (filter ? "?" + filter.slice(1) : "")}
                className="px-1 text-sm underline"
              >
                {t("clear")}
              </Link>
            )}
          </Form>
          <datalist id="store-carriers">
            {(row?.live ? config.parse(row.live) : draft).carriers
              .split(/[,،\n]/)
              .filter(Boolean)
              .map((v, i) => (
                <option key={i} value={v.trim()} />
              ))}
          </datalist>
          {!rows.length && <Card className="p-6">{t("noOrders")}</Card>}
          {rows.slice(0, 30).map((w) => {
            const o = w.order,
              a = w.address as Record<string, string>;
            const canPay =
              manage &&
              can("INVOICES_VIEW") &&
              can("INVOICES_MANAGE") &&
              ["CONFIRMED", "PREPARING", "SHIPPED", "DELIVERED"].includes(
                w.stage,
              );
            const remaining = o.invoice
              ? o.invoice.total.minus(o.invoice.paidAmount)
              : o.total;
            const base = {
              orderId: w.orderId,
              number: o.orderNumber,
              version: o.updatedAt.toISOString(),
            };
            return (
              <Card
                className="gap-2 p-4"
                key={JSON.stringify([w.orderId, q, coupon, page])}
                data-order-number={o.orderNumber}
              >
                <OrderDetails
                  number={o.orderNumber}
                  summary={
                    <div className="grid min-w-0 flex-1 gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <bdi className="font-semibold">{o.orderNumber}</bdi>
                        <time
                          className="block text-xs text-muted-foreground"
                          dateTime={o.createdAt.toISOString()}
                        >
                          {when.format(o.createdAt)}
                        </time>
                      </div>
                      <div className="min-w-0 break-words">
                        <bdi>{o.customerName}</bdi>
                        <bdi className="block text-xs text-muted-foreground">
                          {o.customerPhone}
                        </bdi>
                      </div>
                      <div>
                        {t(w.stage)}
                        <div className="text-xs text-muted-foreground">
                          {t(o.invoice?.paymentStatus || "UNPAID")}
                        </div>
                      </div>
                      <div>
                        <bdi className="font-semibold">
                          {o.total.toFixed(2)} MAD
                        </bdi>
                        {w.coupon && (
                          <div className="break-all text-xs text-muted-foreground">
                            <bdi>{w.coupon.code}</bdi> ·{" "}
                            <bdi>
                              −{a.shippingBeforeCoupon || w.discount.toFixed(2)}{" "}
                              MAD
                            </bdi>
                          </div>
                        )}
                      </div>
                    </div>
                  }
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <Link
                      className="underline"
                      href={"/dashboard/orders/" + w.orderId}
                    >
                      {t("order")} · {o.orderNumber}
                    </Link>
                    <span>{t(w.payment)}</span>
                  </div>
                  <div>
                    {o.customerName} · <bdi>{o.customerPhone}</bdi> ·{" "}
                    {o.customerEmail}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>{t(a.delivery)}</span>
                    {(
                      [
                        "region",
                        "city",
                        "address",
                        "extra",
                        "postal",
                        "instructions",
                      ] as const
                    ).map(
                      (k) =>
                        a[k] && (
                          <span key={k}>
                            {t(k)} · <bdi>{a[k]}</bdi>
                          </span>
                        ),
                    )}
                    {o.notes && (
                      <span>
                        {t("notes")} · {o.notes}
                      </span>
                    )}
                    {w.carrier && (
                      <span>
                        {t("carrier")} · {w.carrier}
                      </span>
                    )}
                    {w.tracking && (
                      <span>
                        {t("tracking")} · <bdi>{w.tracking}</bdi>
                      </span>
                    )}
                  </div>
                  {w.coupon && (
                    <div className="flex flex-wrap gap-3 rounded-md bg-muted p-2">
                      <Link
                        href={
                          path +
                          "/orders?coupon=" +
                          encodeURIComponent(w.coupon.code)
                        }
                        className="font-semibold text-primary underline"
                      >
                        {t("coupon")} · <bdi>{w.coupon.code}</bdi> ·{" "}
                        {t("usageHistory")}
                      </Link>
                      {w.releasedAt && (
                        <span>
                          {t("releasedUse")} · {when.format(w.releasedAt)}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="overflow-x-auto">
                    <table className="w-full text-start text-sm">
                      <caption className="sr-only">
                        {t("orderDetails")} {o.orderNumber}
                      </caption>
                      <thead>
                        <tr className="border-b">
                          {[
                            "products",
                            "quantity",
                            "unitPrice",
                            "lineTotal",
                          ].map((k) => (
                            <th
                              key={k}
                              className="p-2 text-end first:text-start"
                            >
                              {t(k)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {o.items.map((i) => (
                          <tr key={i.id} className="border-b">
                            <th
                              scope="row"
                              className="p-2 text-start font-medium"
                            >
                              {i.onlineName}
                              {i.options.map((v, j) => (
                                <div
                                  key={j}
                                  className="text-xs font-normal text-muted-foreground"
                                >
                                  {v.groupName} · {v.optionName}{" "}
                                  {!v.priceAdjustment.isZero() && (
                                    <bdi>
                                      ({v.priceAdjustment.toString()} MAD)
                                    </bdi>
                                  )}
                                </div>
                              ))}
                            </th>
                            <td className="p-2 text-end">
                              {i.quantity.toString()}
                            </td>
                            <td className="whitespace-nowrap p-2 text-end">
                              <bdi>{i.price.toFixed(2)} MAD</bdi>
                            </td>
                            <td className="whitespace-nowrap p-2 text-end">
                              <bdi>
                                {i.quantity.mul(i.price).toFixed(2)} MAD
                              </bdi>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <dl className="ms-auto grid w-full max-w-sm grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-2 tabular-nums">
                    {Object.entries({
                      subtotal: o.total
                        .minus(w.shipping)
                        .plus(w.discount)
                        .toFixed(2),
                      discount: w.discount.isZero()
                        ? "0.00"
                        : w.discount.negated().toFixed(2),
                      shipping: w.shipping.toFixed(2),
                      total: o.total.toFixed(2),
                      ...(can("INVOICES_VIEW") && o.invoice
                        ? {
                            paidAmount: o.invoice.paidAmount.toFixed(2),
                            balanceDue: o.invoice.total
                              .minus(o.invoice.paidAmount)
                              .toFixed(2),
                          }
                        : {}),
                    }).map(([k, v]) => (
                      <div
                        key={k}
                        className={
                          k === "total"
                            ? "contents text-base font-bold"
                            : "contents"
                        }
                      >
                        <dt>{t(k)}</dt>
                        <dd className="text-end">
                          <bdi>{v} MAD</bdi>
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {a.shippingBeforeCoupon && (
                    <p className="text-end">
                      {t("shippingDiscount")} ·{" "}
                      <bdi>{a.shippingBeforeCoupon} MAD</bdi>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {manage &&
                      can("PRODUCTS_VIEW") &&
                      !o.invoice &&
                      !w.consumedAt &&
                      !w.releasedAt &&
                      ["PENDING", "CONFIRMED", "PREPARING"].includes(
                        w.stage,
                      ) && (
                        <EditOnlineProducts
                          key={base.version}
                          {...base}
                          initial={o.items.map((i) => ({
                            id: i.productId,
                            title: i.onlineName || "",
                            price: i.price.toFixed(2),
                            quantity: i.quantity.toNumber(),
                            variant: i.options
                              .map((v) => v.optionName)
                              .join(" · "),
                            options: i.options.flatMap((v) =>
                              v.optionId ? [v.optionId] : [],
                            ),
                          }))}
                          notes={o.notes || ""}
                          total={o.total.toFixed(2)}
                        />
                      )}
                    {canPay && remaining.gt(0) && (
                      <OnlinePayment
                        key={base.version + remaining.toString()}
                        {...base}
                        invoiceId={o.invoice?.id ?? null}
                        expectedPaid={
                          o.invoice?.paidAmount.toFixed(2) ?? "0.00"
                        }
                        remaining={remaining.toFixed(2)}
                        bank={w.payment === "bank"}
                      />
                    )}
                  </div>
                  {canPay && !!o.invoice?.payments?.length && (
                    <PaymentHistory
                      payments={o.invoice.payments.map((p) => ({
                        ...p,
                        amount: p.amount.toNumber(),
                      }))}
                    />
                  )}
                  {manage && (
                    <OrderTools
                      id={w.orderId}
                      stages={transitions[w.stage].filter((x) =>
                        x === "RETURNED"
                          ? can("RETURNS_MANAGE")
                          : x === "DELIVERED"
                            ? !!w.consumedAt
                            : x === "CANCELLED"
                              ? !w.consumedAt
                              : true,
                      )}
                      invoice={
                        !w.consumedAt &&
                        ["CONFIRMED", "PREPARING", "SHIPPED"].includes(
                          w.stage,
                        ) &&
                        can("INVOICES_MANAGE") &&
                        can("INVOICES_VIEW")
                      }
                      details={{
                        address: a.address,
                        extra: a.extra,
                        postal: a.postal,
                        instructions: a.instructions,
                        carrier: w.carrier || "",
                        tracking: w.tracking || "",
                      }}
                      editable={
                        !!transitions[w.stage].length && w.stage !== "DELIVERED"
                      }
                    />
                  )}
                  {o.invoice && can("INVOICES_VIEW") && (
                    <div className="flex gap-4 text-primary">
                      <Link href={"/dashboard/invoices/" + o.invoice.id}>
                        {t("invoice")} · {o.invoice.invoiceNumber}
                      </Link>
                      <Link
                        href={"/dashboard/invoices/" + o.invoice.id + "/print"}
                      >
                        {t("print")}
                      </Link>
                      {can("RETURNS_MANAGE") && (
                        <Link href="/dashboard/sales-returns/new">
                          {t("returns")}
                        </Link>
                      )}
                    </div>
                  )}
                </OrderDetails>
              </Card>
            );
          })}
          {pager(rows.length > 30)}
        </div>
      );
    }
    if (tab !== "overview") {
      const [products, best, history] = await Promise.all([
        catalog(draft, locale),
        bestIds(),
        prisma.storeRevision.findMany({
          where: { storeId: "main" },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
      ]);
      return (
        <Editor
          key={tab}
          draft={draft}
          revision={row?.revision ?? 0}
          published={published}
          tab={tab}
          products={products}
          best={best}
          publish={can("SETTINGS_MANAGE")}
          priceAccess={can("PRODUCTS_MANAGE") && can("PRODUCTS_VIEW")}
          history={history.map((h) => ({
            date: h.createdAt.toISOString(),
            config: config.parse(h.config),
          }))}
        />
      );
    }
    const view = can("ORDERS_VIEW"),
      finance = view && can("REPORTS_VIEW");
    const where: Prisma.OrderWhereInput = { source: "ECOMMERCE" };
    const [publishedCount, out, count, pending, recent, totals, trend, best] =
      await Promise.all([
        prisma.storeListing.count({ where: visible(new Date()) }),
        prisma.storeListing.count({
          where: {
            AND: [visible(new Date()), { product: { quantity: { lt: 1 } } }],
          },
        }),
        view ? prisma.order.count({ where }) : 0,
        view ? prisma.webOrder.count({ where: { stage: "PENDING" } }) : 0,
        view
          ? prisma.order.findMany({
              where,
              orderBy: { createdAt: "desc" },
              take: 6,
              select: { id: true, orderNumber: true, total: true },
            })
          : [],
        finance
          ? prisma.invoice.aggregate({
              where: { order: where },
              _sum: { paidAmount: true },
              _avg: { total: true },
            })
          : null,
        finance
          ? prisma.$queryRaw<
              { day: string; amount: number }[]
            >`SELECT to_char(i."createdAt",'YYYY-MM-DD') AS "day", SUM(i."paidAmount")::float8 AS "amount" FROM "Invoice" i JOIN "Order" o ON o.id=i."orderId" WHERE o.source='ECOMMERCE' AND i."createdAt">CURRENT_DATE-30 GROUP BY 1 ORDER BY 1`
          : [],
        view
          ? prisma.orderItem.groupBy({
              by: ["onlineName"],
              where: { order: { ...where, status: "COMPLETED" } },
              _sum: { quantity: true },
              orderBy: { _sum: { quantity: "desc" } },
              take: 6,
            })
          : [],
      ]);
    const stats = {
      ...(finance
        ? {
            revenue: Number(totals?._sum.paidAmount).toFixed(2) + " MAD",
            average: Number(totals?._avg.total).toFixed(2) + " MAD",
          }
        : {}),
      ...(view ? { orders: count, PENDING: pending } : {}),
      products: publishedCount,
      outOfStock: out,
    };
    const progress = [
      !!local(draft.name, locale),
      publishedCount > 0,
      draft.delivery || draft.pickup,
      Object.values(draft.methods).some((m) => m.enabled),
      published,
    ].filter(Boolean).length;
    return (
      <>
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <strong>{t(published ? "published" : "offline")}</strong>
            {published && (
              <a
                className="flex gap-2 text-primary"
                href="/"
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={18} />
                {t("visit")}
              </a>
            )}
            {can("ECOMMERCE_MANAGE") && (
              <Link
                className="flex gap-2 rounded-lg bg-primary px-4 py-2 text-white"
                href={path + "/appearance"}
              >
                <Eye size={18} />
                {t("preview")}
              </Link>
            )}
          </div>
          <label>
            {t("setup")} · {progress}/5
            <progress
              className="block w-full accent-primary"
              value={progress}
              max={5}
            />
          </label>
        </Card>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries(stats).map(([k, v]) => (
            <Card key={k} className="p-4">
              {t(k)}
              <strong className="text-xl">
                {k === "PENDING" ? <PendingOnlineTotal initial={pending} /> : v}
              </strong>
            </Card>
          ))}
        </div>
        {finance && (
          <Card className="p-4">
            <strong>{t("revenue")} · 30d</strong>
            {!trend.length ? (
              t("empty")
            ) : (
              <div className="flex h-40 items-end gap-2">
                {trend.map((r) => (
                  <div
                    key={r.day}
                    title={r.day + " · " + r.amount + " MAD"}
                    className="min-w-1 flex-1 rounded-t bg-blue-500"
                    style={{
                      height:
                        Math.max(
                          2,
                          (100 * r.amount) /
                            Math.max(1, ...trend.map((x) => x.amount)),
                        ) + "%",
                    }}
                  />
                ))}
              </div>
            )}
          </Card>
        )}
        {view && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Card className="p-4">
              <strong>{t("recent")}</strong>
              {!recent.length && t("noOrders")}
              {recent.map((o) => (
                <Link
                  key={o.id}
                  href={path + "/orders?q=" + encodeURIComponent(o.orderNumber)}
                >
                  {o.orderNumber} · {o.total.toFixed(2)} MAD
                </Link>
              ))}
            </Card>
            <Card className="p-4">
              <strong>{t("best")}</strong>
              {!best.length && t("empty")}
              {best.map((x) => (
                <p key={x.onlineName}>
                  {x.onlineName} · {Number(x._sum.quantity)}
                </p>
              ))}
            </Card>
          </div>
        )}
      </>
    );
  }
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">
        {dictionary.settings.business.features.ECOMMERCE.label}
      </h1>
      <nav className="flex gap-3 overflow-x-auto border-b [scrollbar-width:none]">
        {tabs.map((x, i) => {
          if (!allowed(x, can)) return null;
          const Icon = icons[i];
          return (
            <Link
              key={x}
              prefetch={false}
              aria-current={x === tab ? "page" : undefined}
              className="flex items-center gap-2 whitespace-nowrap border-b-2 border-transparent px-2 py-3 text-sm hover:text-primary aria-[current=page]:border-primary aria-[current=page]:font-bold aria-[current=page]:text-primary"
              href={path + (i ? "/" + x : "")}
            >
              <Icon size={16} />
              {t(x)}
              {x === "orders" && <PendingOnlineBadge />}
            </Link>
          );
        })}
      </nav>
      {await content(tab)}
    </div>
  );
}
