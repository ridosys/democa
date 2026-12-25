"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hasPermission } from "@/lib/permissions";
import { hasFeature } from "@/lib/features";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { path } from "./config";
import { canAssign, deliverySteps, nextDeliveryStep } from "./delivery";
import { authorize } from "./service";
import { changeStage, lockOrder } from "./transactions";

const id = z.string().min(1).max(100);
const profile = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d ()-]{7,25}$/)
    .refine((v) => /^\d{7,15}$/.test(v.replace(/\D/g, ""))),
  email: z.union([z.email().max(254), z.literal("")]),
  address: z.string().trim().max(500),
  notes: z.string().trim().max(1500),
});

export async function saveCourier(courierId: string | null, form: FormData) {
  if (!(await hasPermission("ORDERS_MANAGE"))) throw Error("Forbidden");
  const data = profile.parse(Object.fromEntries(form));
  if (courierId === null) await prisma.courier.create({ data });
  else
    await prisma.courier.update({ where: { id: id.parse(courierId) }, data });
  revalidatePath("/dashboard/couriers");
  revalidatePath("/dashboard/orders/new");
  revalidatePath(path + "/couriers");
  revalidatePath(path + "/orders");
}

export async function rotateCourier(courierId: string) {
  if (!(await hasPermission("ORDERS_MANAGE"))) throw Error("Forbidden");
  await prisma.courier.update({
    where: { id: id.parse(courierId) },
    data: { accessKey: randomUUID() },
  });
  revalidatePath("/dashboard/couriers");
  revalidatePath("/dashboard/orders/new");
  revalidatePath(path + "/couriers");
}

export async function assignCourier(
  orderId: string,
  courierId: string | null,
  previous: string | null,
) {
  await authorize("ORDERS_VIEW", "ORDERS_MANAGE");
  id.parse(orderId);
  id.nullable().parse(courierId);
  await prisma.$transaction(async (tx) => {
    const w = await lockOrder(tx, orderId);
    const delivery = (w.address as Record<string, unknown>)?.delivery;
    if (
      !canAssign(w.stage, delivery) ||
      w.courierId !== previous ||
      w.releasedAt ||
      (w.expires && w.expires <= new Date())
    )
      throw Error("Unavailable");
    if (w.stage === "PENDING") {
      if (!courierId) throw Error("Missing courier");
      await tx.order.update({
        where: { id: orderId },
        data: { status: "PROCESSING" },
      });
    }
    await tx.webOrder.update({
      where: { orderId },
      data: {
        courierId,
        ...(w.stage === "PENDING" ? { stage: "CONFIRMED", expires: null } : {}),
      },
    });
  });
  revalidatePath(path + "/orders");
}

export async function advanceDelivery(
  key: string,
  orderId: string,
  stage: string,
  staff = false,
) {
  if (staff === true) {
    id.parse(orderId);
    z.uuid().parse(key);
    const target = z.enum(deliverySteps).parse(stage);
    await prisma.$transaction(async (tx) => {
      const order = await lockStaffOrder(tx, orderId);
      const delivery = order.staffDelivery;
      if (
        !delivery?.courierId ||
        nextDeliveryStep(delivery.stage) !== stage ||
        (stage === "DELIVERED" && !order.invoice)
      )
        throw Error("Unavailable");
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Courier"
        WHERE id=${delivery.courierId} AND "accessKey"=${key} FOR SHARE`;
      if (rows.length !== 1) throw Error("Unavailable");
      await tx.staffDelivery.update({
        where: { orderId },
        data: { stage: target },
      });
    });
    revalidatePath("/dashboard/orders/" + orderId);
    revalidatePath("/courier/" + key);
    return;
  }
  if (!(await hasFeature("ECOMMERCE"))) throw Error("Disabled");
  await changeStage(
    id.parse(orderId),
    z.enum(deliverySteps).parse(stage),
    false,
    z.uuid().parse(key),
  );
  revalidatePath(path + "/orders");
  revalidatePath("/courier/" + key);
}

async function lockStaffOrder(tx: Prisma.TransactionClient, orderId: string) {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id=${orderId} FOR UPDATE`;
  return tx.order.findFirstOrThrow({
    where: {
      id: orderId,
      source: "STAFF",
      type: "RETAIL",
      status: { not: "CANCELLED" },
    },
    select: { staffDelivery: true, invoice: { select: { id: true } } },
  });
}

export async function assignStaffCourier(
  orderId: string,
  courierId: string | null,
  previous: string | null,
) {
  if (!(await hasPermission("ORDERS_MANAGE"))) throw Error("Forbidden");
  id.parse(orderId);
  id.nullable().parse(courierId);
  await prisma.$transaction(async (tx) => {
    const { staffDelivery } = await lockStaffOrder(tx, orderId);
    if (
      (staffDelivery?.courierId ?? null) !== previous ||
      staffDelivery?.stage === "DELIVERED"
    )
      throw Error("Unavailable");
    await tx.staffDelivery.upsert({
      where: { orderId },
      create: { orderId, courierId },
      update: { courierId },
    });
  });
  revalidatePath("/dashboard/orders/" + orderId);
}
