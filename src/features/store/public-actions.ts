"use server";
import { cookies, headers } from "next/headers";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { addresses, sessionHash, sessionKey } from "./shopper";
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
      await sessionHash(),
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

export async function manageShopper(form: FormData) {
  try {
    const action = z.enum(["login", "save", "logout"]).parse(form.get("action"));
    const jar = await cookies();
    const key = await sessionHash();
    if (action === "logout") {
      jar.delete(sessionKey);
      if (key)
        await prisma.storeAccount.updateMany({
          where: { sessionHash: key },
          data: { sessionHash: null, expires: null },
        });
      return true;
    }
    await gate("shopper", 10);
    if (!(await liveStore())?.flags.account) return false;
    const name = z.string().trim().min(2).max(180);
    if (action === "save") {
      if (!key) return false;
      const updated = await prisma.storeAccount.updateMany({
        where: { sessionHash: key, expires: { gt: new Date() } },
        data: {
          name: name.parse(form.get("name")),
          phone: z.string().trim().max(25).parse(form.get("phone")),
          addresses: addresses.parse(
            form
              .getAll("city")
              .map((city, i) => ({
                city,
                address: form.getAll("address")[i],
              }))
              .filter((a) => a.city || a.address),
          ),
        },
      });
      return updated.count === 1;
    }
    const email = z.email().max(180).parse(form.get("email")).toLowerCase();
    const password = z
      .string()
      .min(12)
      .max(72)
      .refine((s) => Buffer.byteLength(s) <= 72)
      .parse(form.get("password"));
    const token = randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 14 * 86400000);
    const session = { sessionHash: hash(token), expires };
    const record = await prisma.storeAccount.findUnique({
      where: { email },
      select: { password: true },
    });
    if (!record || !(await bcrypt.compare(password, record.password)))
      return false;
    await prisma.storeAccount.update({ where: { email }, data: session });
    jar.set(sessionKey, token, {
      expires,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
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
