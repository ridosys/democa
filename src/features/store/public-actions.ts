"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { contactMessage } from "./contact-message";
import { prisma } from "@/lib/prisma";
import { trackingCodePattern } from "./tracking-code";
import { liveStore } from "./service";
import { hash, place, expire } from "./transactions";
async function gate(action: string, max: number) {
  const c = await liveStore();
  if (!c || c.maintenance) throw Error();
  const h = await headers(),
    ip =
      h.get("x-real-ip") ||
      h.get("x-forwarded-for")?.split(",").at(-1) ||
      "local";
  const minute = Math.floor(Date.now() / 60000),
    id = hash(action + ip + minute);
  const row = await prisma.storeThrottle.upsert({
    where: { id },
    create: { id, until: new Date((minute + 2) * 60000) },
    update: { count: { increment: 1 } },
  });
  if (row.count > max) throw Error();
  return c;
}
export async function checkoutOrder(input: unknown, quote?: string) {
  try {
    await gate("checkout", 20);
    await expire();
    return await place(
      input,
      quote === undefined ? undefined : z.string().length(64).parse(quote),
    );
  } catch {
    return null;
  }
}
export async function track(token: string) {
  try {
    await gate("track", 25);
    const row = await prisma.webOrder.findUnique({
      where: {
        tokenHash: hash(
          z.string().trim().regex(trackingCodePattern).parse(token),
        ),
      },
      select: {
        payment: true,
        shipping: true,
        discount: true,
        address: true,
        stage: true,
        carrier: true,
        tracking: true,
        order: {
          select: {
            items: {
              select: { onlineName: true, quantity: true, price: true },
            },
            orderNumber: true,
            total: true,
            invoice: { select: { paymentStatus: true } },
          },
        },
      },
    });
    if (row)
      return {
        items: row.order.items.map((i) => ({
          name: i.onlineName,
          quantity: i.quantity.toString(),
          price: i.price.toFixed(2),
        })),
        payment: row.payment,
        shipping: row.shipping.toFixed(2),
        discount: row.discount.toFixed(2),
        pickup:
          (row.address as { delivery?: string } | null)?.delivery === "pickup",
        stage: row.stage,
        carrier: row.carrier,
        tracking: row.tracking,
        number: row.order.orderNumber,
        total: row.order.total.toFixed(2),
        status: row.order.invoice?.paymentStatus ?? "UNPAID",
      };
  } catch {}
  return null;
}
export async function subscribe(value: unknown) {
  try {
    await gate("newsletter", 5);
    const email = z.email().max(200).parse(value).toLowerCase();
    await prisma.storeSubscriber.upsert({
      where: { email },
      update: {},
      create: { email },
    });
    return true;
  } catch {
    return false;
  }
}

export async function submitContact(input: unknown) {
  try {
    const data = contactMessage.parse(input);
    const c = await gate("contact", 5);
    if (c.deletedPages.includes("contact")) return false;
    const result = await prisma.storeMessage.createMany({ data: [data], skipDuplicates: true });
    if (result.count) return true;
    // A retry after a lost response must match the original submission.
    return (await prisma.storeMessage.count({ where: data })) === 1;
  } catch {
    return false;
  }
}
