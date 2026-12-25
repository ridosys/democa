import "server-only";
import { nextDeliveryStep } from "./delivery";
import { listingPrice } from "./listing-price";
import { trackingCodes } from "./tracking-code";
import { createHash } from "node:crypto";
import { z } from "zod";
import { Prisma, type WebStage } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeArabicName } from "@/lib/arabic-name";
import { generateDocumentNumber } from "@/lib/document-number";
import { config, paymentKeys, local, listingContent, checkoutFieldState, optionalCheckoutFields } from "./config";
import { visible, projection } from "./service";

type Tx = Prisma.TransactionClient;
const D = Prisma.Decimal;
const short = z.string().trim().max(180).default("");
export const checkout = z.object({
  requestId: z.uuid(),
  locale: z.enum(["ar", "fr", "en"]),
  name: short,
  phone: short,
  email: z.union([z.email(), z.literal("")]).default(""),
  city: short,
  region: short,
  address: short,
  extra: short,
  postal: short,
  notes: short,
  instructions: short,
  delivery: z.enum(["delivery", "pickup"]),
  method: z.enum(paymentKeys),
  coupon: short,
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        quantity: z.number().int().min(1).max(999),
        options: z.array(z.string().max(120)).max(50),
      }),
    )
    .min(1)
    .max(80),
});
export function hash(v: string) {
  return createHash("sha256").update(v).digest("hex");
}
function guard(ok: unknown): asserts ok {
  if (!ok) throw Error("unavailable");
}
const norm = (v: string) => v.trim().toLowerCase();
export function buyerPhone(phone: string) {
  return phone.replace(/[\s()-]/g, "").replace(/^(\+212|00212|212)/, "0");
}
export function active(start: Date | null, end: Date | null, now: Date) {
  return (!start || start <= now) && (!end || end > now);
}
// Recheck inside the transaction. An installation override takes priority over the preset.
async function onlineEnabled(tx: Tx) {
  const [row] = await tx.$queryRaw<{ enabled: boolean }[]>`
 SELECT COALESCE(
   (SELECT enabled FROM "FeatureOverride" WHERE key='ECOMMERCE'),
   (SELECT enabled FROM "FeatureDefault" WHERE key='ECOMMERCE'
     AND "businessTypeId"=COALESCE(
       (SELECT "businessTypeId" FROM "SystemSettings" LIMIT 1),
       (SELECT id FROM "BusinessTypeDef" WHERE key='RETAIL')
     )),false) AS enabled`;
  return row.enabled;
}
type PriceInput = Pick<
  z.infer<typeof checkout>,
  "locale" | "delivery" | "city" | "region" | "coupon" | "items"
>;
async function priceItems(
  tx: Tx,
  c: ReturnType<typeof config.parse>,
  data: PriceInput,
  buyer: string,
  now: Date,
  editing?: {
    held: Map<string, number>;
    couponId: string | null;
    items: {
      productId: string;
      price: Prisma.Decimal;
      onlineName: string | null;
      options: { optionId: string | null }[];
    }[];
  },
) {
  const pickup = data.delivery === "pickup";
  const zones = c.zones.filter(
    (z) =>
      (!z.city || norm(z.city) === norm(data.city)) &&
      (!z.region || norm(z.region) === norm(data.region)),
  );
  if (!pickup) {
    guard(!zones.some((z) => z.restricted));
    if (c.zones.length) guard(data.city);
    if (c.zones.some((z) => z.region)) guard(data.region);
  }
  const rate = zones.find((x) => x.city) || zones[0];
  let shipping = new D(pickup ? 0 : (rate?.fee ?? c.fee));
  const code = data.coupon.toUpperCase();
  if (code)
    await tx.$queryRaw`SELECT id FROM "StoreCoupon" WHERE code=${code} FOR UPDATE`;
  const coupon = code
    ? await tx.storeCoupon.findUnique({ where: { code } })
    : null;
  if (code)
    guard(
      coupon &&
        (editing?.couponId === coupon.id ||
          (coupon.active && active(coupon.starts, coupon.ends, now))),
    );
  const ids = [...new Set(data.items.map((r) => r.id))].sort();
  const listings = await tx.storeListing.findMany({
    where: { ...visible(now), productId: { in: ids } },
    select: projection,
  });
  guard(ids.length === listings.length);
  let subtotal = new D(0),
    eligible = new D(0);
  const counts = new Map<string, number>();
  const lines = data.items.map((row) => {
    const listing = listings.find((r) => r.productId === row.id)!;
    const p = listing.product,
      base = listingPrice(c.tier, p, listing.price);
    guard(base && base.gt(0));
    const selected = p.optionGroups.flatMap((g) => {
      const options = g.options.filter((o) => row.options.includes(o.id));
      guard(
        (!g.isRequired || options.length) &&
          (g.allowMultiple || options.length <= 1),
      );
      return options.map((o) => ({
        optionId: o.id,
        groupName: g.name,
        optionName: o.name,
        priceAdjustment: o.priceAdjustment,
      }));
    });
    guard(selected.length === row.options.length);
    const original = editing?.items.find(
      (i) =>
        i.productId === row.id &&
        i.options.length === row.options.length &&
        i.options.every((o) => o.optionId && row.options.includes(o.optionId)),
    );
    const price =
      original?.price ??
      selected
        .reduce((v, o) => v.plus(o.priceAdjustment), base.toDecimalPlaces(2))
        .toDecimalPlaces(2);
    guard(price.gt(0));
    const line = price.mul(row.quantity);
    subtotal = subtotal.plus(line);
    if (
      (!coupon?.productId || coupon.productId === row.id) &&
      (!coupon?.categoryId || coupon.categoryId === p.category.id)
    )
      eligible = eligible.plus(line);
    const count = (counts.get(row.id) || 0) + row.quantity;
    guard(p.quantity.plus(editing?.held.get(row.id) ?? 0).gte(count));
    counts.set(row.id, count);
    return {
      productId: row.id,
      price,
      quantity: row.quantity,
      onlineName:
        original?.onlineName ||
        local(listingContent.parse(listing.content).title, data.locale) ||
        p.name,
      options: { create: selected },
    };
  });
  guard(subtotal.gte(c.minimum));
  if (c.free && subtotal.gte(c.free)) shipping = new D(0);
  const shippingBeforeCoupon = shipping;
  let discount = new D(0);
  if (coupon) {
    guard(eligible.gt(0) && subtotal.gte(coupon.minimum));
    const where = { couponId: coupon.id, releasedAt: null };
    if (coupon.maximum && !editing)
      guard((await tx.webOrder.count({ where })) < coupon.maximum);
    if (coupon.perBuyer && !editing)
      guard(
        (await tx.webOrder.count({ where: { ...where, buyer } })) <
          coupon.perBuyer,
      );
    if (coupon.kind === "shipping") shipping = new D(0);
    else
      discount = D.min(
        eligible,
        coupon.kind === "percentage"
          ? eligible.mul(coupon.value).div(100).toDecimalPlaces(2)
          : coupon.value,
      );
  }
  const total = subtotal.plus(shipping).minus(discount);
  guard(total.lt(100000000));
  const summary = {
    subtotal: subtotal.toFixed(2),
    shipping: shipping.toFixed(2),
    discount: discount.toFixed(2),
    total: total.toFixed(2),
  };
  return {
    ids,
    lines,
    counts,
    summary,
    total,
    shipping,
    discount,
    coupon,
    shippingBeforeCoupon,
  };
}

export async function place(input: unknown, accepted?: string, session?: string | null) {
  const data = checkout.parse(input),
    phone = buyerPhone(data.phone),
    buyer = hash(phone);
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  guard(secret);
  const fingerprint = hash(JSON.stringify(data)),
    { current: token, legacy } = trackingCodes(secret, fingerprint);
  return prisma.$transaction(async (tx) => {
    // Serialize retries before reading stock. An identical retry can retrieve its original receipt.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${data.requestId},0))`;
    guard(await onlineEnabled(tx));
    const previous = await tx.webOrder.findUnique({
      where: { requestId: data.requestId },
      select: { fingerprint: true, tokenHash: true },
    });
    if (previous) {
      guard(previous.fingerprint === fingerprint);
      if (previous.tokenHash === hash(legacy)) return { token: legacy };
      guard(previous.tokenHash === hash(token));
      return { token };
    }
    const [store] = await tx.$queryRaw<
      { live: unknown }[]
    >`SELECT live FROM "Store" WHERE id='main' AND published FOR SHARE`;
    const c = config.parse(store?.live);
    const pickup = data.delivery === "pickup",
      now = new Date();
    guard(
      !c.maintenance &&
        (pickup ? c.pickup : c.delivery) &&
        c.methods[data.method].enabled,
    );
    guard(
      data.method === "bank" ||
        (pickup ? data.method === "pickup" : data.method === "cod"),
    );
    if (accepted) {
      guard(data.name.length >= 2 && /^\+?\d{8,15}$/.test(phone));
    }
    for (const field of optionalCheckoutFields) {
      const state = checkoutFieldState(c, field, pickup);
      if (!state.visible) data[field] = "";
      if (accepted && state.required) guard(data[field]);
    }
    const {
      ids,
      lines,
      counts,
      summary,
      total,
      shipping,
      discount,
      coupon,
      shippingBeforeCoupon,
    } = await priceItems(tx, c, data, buyer, now);
    const quote = hash(
      fingerprint + JSON.stringify(summary) + JSON.stringify(lines),
    );
    if (accepted === undefined) return { summary, quote };
    guard(accepted === quote);
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${buyer},1))`;
    const customer =
      (await tx.customer.findFirst({
        where: { phone },
        select: { id: true },
      })) ??
      (await tx.customer.create({
        data: {
          name: data.name,
          nameNormalized: normalizeArabicName(data.name),
          phone,
          email: data.email || null,
        },
      }));
    const orderNumber = await generateDocumentNumber("ORDER", tx);
    const account = session && c.flags.account ? await tx.storeAccount.findUnique({
      where: { sessionHash: session, expires: { gt: now } }, select: { id: true },
    }) : null;
    const order = await tx.order.create({
      data: {
        orderNumber,
        customerId: customer.id,
        customerName: data.name,
        customerPhone: phone,
        customerEmail: data.email || null,
        notes: data.notes,
        source: "ECOMMERCE",
        total,
        items: { create: lines },
        online: {
          create: {
            buyer,
            requestId: data.requestId,
            tokenHash: hash(token),
            ...(account && { purchase: { create: { accountId: account.id } } }),
            fingerprint,
            shipping,
            discount,
            payment: data.method,
            couponId: coupon?.id,
            expires: new Date(Date.now() + c.sizes.reservationMinutes * 60000),
            address: {
              delivery: data.delivery,
              ...(coupon?.kind === "shipping"
                ? { shippingBeforeCoupon: shippingBeforeCoupon.toFixed(2) }
                : {}),
              city: data.city,
              region: data.region,
              address: data.address,
              extra: data.extra,
              postal: data.postal,
              instructions: data.instructions,
            },
          },
        },
      },
    });
    for (const id of ids) {
      const quantity = counts.get(id)!;
      guard(
        (
          await tx.product.updateMany({
            where: { id, status: "ACTIVE", quantity: { gte: quantity } },
            data: { quantity: { decrement: quantity } },
          })
        ).count === 1,
      );
      await tx.inventoryMovement.create({
        data: {
          productId: id,
          quantity,
          type: "OUT",
          reference: order.id,
          reason: "Reservation " + orderNumber,
        },
      });
    }
    return { token };
  });
}
export const transitions: Record<WebStage, WebStage[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["SHIPPED", "DELIVERED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: ["RETURNED"],
  CANCELLED: [],
  RETURNED: [],
};
export async function lockOrder(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id=${id} FOR UPDATE`;
  return tx.webOrder.findUniqueOrThrow({ where: { orderId: id } });
}
export async function changeStage(
  orderId: string,
  stage: WebStage,
  expired = false,
  courierKey?: string,
) {
  return prisma.$transaction(async (tx) => {
    const w = await lockOrder(tx, orderId);
    if (courierKey !== undefined) {
      guard(w.courierId && nextDeliveryStep(w.stage) === stage &&
        (w.address as Record<string, unknown>)?.delivery === "delivery");
      // Keep link rotation and delivery updates serialized until commit.
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Courier"
        WHERE id=${w.courierId} AND "accessKey"=${courierKey} FOR SHARE`;
      guard(rows.length === 1);
    }
    if (w.stage === stage) return;
    const overdue = w.expires && w.expires <= new Date();
    if (expired && !overdue) return;
    guard(
      transitions[w.stage].includes(stage) &&
        (!overdue || stage === "CANCELLED"),
    );
    if (stage === "DELIVERED" || stage === "RETURNED") guard(w.consumedAt);
    if (stage === "RETURNED")
      guard(
        await tx.salesReturn.count({
          where: { invoice: { orderId }, status: "CONFIRMED" },
        }),
      );
    if (stage === "CANCELLED") {
      guard(!w.consumedAt && !w.releasedAt);
      const items = await tx.orderItem.findMany({
        where: { orderId },
        orderBy: { productId: "asc" },
      });
      for (const { productId, quantity } of items) {
        await tx.product.update({
          where: { id: productId },
          data: { quantity: { increment: quantity } },
        });
        await tx.inventoryMovement.create({
          data: {
            productId,
            quantity,
            type: "IN",
            reference: orderId,
            reason: "Reservation released",
          },
        });
      }
    }
    await tx.webOrder.update({
      where: { orderId },
      data: {
        stage,
        expires: null,
        releasedAt: stage === "CANCELLED" ? new Date() : undefined,
      },
    });
    if (!w.consumedAt)
      await tx.order.update({
        where: { id: orderId },
        data: { status: stage === "CANCELLED" ? "CANCELLED" : "PROCESSING" },
      });
  });
}
export async function expire() {
  const rows = await prisma.webOrder.findMany({
    where: {
      stage: "PENDING",
      expires: { lte: new Date() },
      consumedAt: null,
      releasedAt: null,
    },
    select: { orderId: true },
    take: 50,
  });
  for (const row of rows) await changeStage(row.orderId, "CANCELLED", true);
  return rows.length;
}
export async function consume(tx: Tx, orderId: string, invoiceId: string) {
  const updated = await tx.webOrder.updateMany({
    where: {
      orderId,
      consumedAt: null,
      releasedAt: null,
      stage: { in: ["CONFIRMED", "PREPARING", "SHIPPED"] },
    },
    data: { consumedAt: new Date(), expires: null },
  });
  guard(updated.count === 1);
  guard(
    (
      await tx.inventoryMovement.updateMany({
        where: { reference: orderId, type: { in: ["OUT", "IN"] } },
        data: { reference: invoiceId },
      })
    ).count,
  );
  await tx.order.update({
    where: { id: orderId },
    data: { status: "COMPLETED" },
  });
}

// Serialize the stock decision with reservations, including a previously listed SKU.
export async function takeStock(
  tx: Tx,
  id: string,
  quantity: Prisma.Decimal | number,
  allowNegative: boolean,
) {
  if (allowNegative) {
    // UPDATE locks this row until commit. Only a negative result needs the
    // extra eligibility reads, keeping the normal POS sale at one write.
    const updated = await tx.product.update({
      where: { id },
      data: { quantity: { decrement: quantity } },
      select: { quantity: true },
    });
    if (updated.quantity.gte(0)) return;
    const held = await tx.orderItem.findFirst({
      where: {
        productId: id,
        order: { online: { releasedAt: null, consumedAt: null } },
      },
      select: { id: true },
    });
    const listing = await tx.storeListing.findUnique({
      where: { productId: id },
      select: { visible: true, starts: true, ends: true },
    });
    if (
      held ||
      (listing?.visible &&
        active(listing.starts, listing.ends, new Date()) &&
        (await onlineEnabled(tx)))
    ) {
      throw Error("INSUFFICIENT_STOCK");
    }
    return;
  }
  const result = await tx.product.updateMany({
    where: { id, quantity: { gte: quantity } },
    data: { quantity: { decrement: quantity } },
  });
  if (!result.count) throw Error("INSUFFICIENT_STOCK");
}

const revisionInput = checkout.pick({ items: true, notes: true }).extend({
  orderId: z.string().min(1).max(120),
  version: z.iso.datetime(),
  quote: z.string().length(64).optional(),
});

// Preview and commit use the same pricing and stock checks. Only a matching
// second request may change the reservation.
export async function reviseOrder(
  input: unknown,
  locale: PriceInput["locale"],
) {
  const data = revisionInput.parse(input);
  return prisma.$transaction(async (tx) => {
    const w = await lockOrder(tx, data.orderId);
    const order = await tx.order.findUniqueOrThrow({
      where: { id: data.orderId },
      include: {
        invoice: { select: { id: true } },
        items: { include: { options: true } },
      },
    });
    guard(
      order.source === "ECOMMERCE" &&
        !order.invoice &&
        !w.consumedAt &&
        !w.releasedAt &&
        ["PENDING", "CONFIRMED", "PREPARING"].includes(w.stage) &&
        (!w.expires || w.expires > new Date()),
    );
    if (order.updatedAt.toISOString() !== data.version) throw Error("changed");
    const store = await tx.store.findUniqueOrThrow({
      where: { id: "main" },
      select: { live: true },
    });
    const c = config.parse(store.live);
    const address = w.address as Record<string, string>;
    const coupon = w.couponId
      ? await tx.storeCoupon.findUniqueOrThrow({ where: { id: w.couponId } })
      : null;
    const held = new Map<string, number>();
    for (const i of order.items)
      held.set(
        i.productId,
        (held.get(i.productId) ?? 0) + i.quantity.toNumber(),
      );
    const {
      lines,
      counts,
      summary,
      total,
      shipping,
      discount,
      shippingBeforeCoupon,
    } = await priceItems(
      tx,
      c,
      {
        items: data.items,
        locale,
        delivery: address.delivery === "pickup" ? "pickup" : "delivery",
        city: address.city || "",
        region: address.region || "",
        coupon: coupon?.code || "",
      },
      w.buyer,
      new Date(),
      { held, items: order.items, couponId: w.couponId },
    );
    const quote = hash(
      JSON.stringify([
        order.id,
        data.version,
        w.stage,
        lines,
        summary,
        data.notes,
      ]),
    );
    if (!data.quote)
      return {
        saved: false,
        quote,
        summary,
        prices: lines.map((i) => i.price.toFixed(2)),
      };
    if (quote !== data.quote) throw Error("changed");
    for (const productId of [
      ...new Set([...counts.keys(), ...held.keys()]),
    ].sort()) {
      const delta = (counts.get(productId) ?? 0) - (held.get(productId) ?? 0);
      if (!delta) continue;
      if (delta > 0) await takeStock(tx, productId, delta, false);
      else
        await tx.product.update({
          where: { id: productId },
          data: { quantity: { increment: -delta } },
        });
      await tx.inventoryMovement.create({
        data: {
          productId,
          type: delta > 0 ? "OUT" : "IN",
          quantity: Math.abs(delta),
          reference: order.id,
          reason: "Reservation edited " + order.orderNumber,
        },
      });
    }
    await tx.orderItem.deleteMany({ where: { orderId: order.id } });
    await tx.order.update({
      where: { id: order.id },
      data: { total, notes: data.notes, items: { create: lines } },
    });
    delete address.shippingBeforeCoupon;
    if (coupon?.kind === "shipping")
      address.shippingBeforeCoupon = shippingBeforeCoupon.toFixed(2);
    await tx.webOrder.update({
      where: { orderId: order.id },
      data: { address, shipping, discount },
    });
    return {
      saved: true,
      quote,
      summary,
      prices: lines.map((i) => i.price.toFixed(2)),
    };
  });
}
