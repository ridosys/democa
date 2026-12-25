import "server-only";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { receiptCode } from "./tracking-code";

export const sessionKey = "store-session";
export const addresses = z
  .array(
    z.object({
      city: z.string().trim().min(1).max(180),
      address: z.string().trim().min(1).max(180),
    }),
  )
  .max(6);

export async function sessionHash() {
  const token = (await cookies()).get(sessionKey)?.value;
  return token ? createHash("sha256").update(token).digest("hex") : null;
}

export async function shopper(history: boolean) {
  const key = await sessionHash();
  if (!key) return null;
  const user = await prisma.storeAccount.findUnique({
    where: { sessionHash: key, expires: { gt: new Date() } },
    select: {
      name: true,
      email: true,
      phone: true,
      addresses: true,
      orders: {
        take: history ? 100 : 0,
        orderBy: { createdAt: "desc" },
        select: {
          order: {
            select: {
              stage: true,
              tokenHash: true,
              fingerprint: true,
              order: { select: { orderNumber: true, total: true } },
            },
          },
        },
      },
    },
  });
  if (!user) return null;
  return {
    ...user,
    addresses: addresses.parse(user.addresses),
    orders: user.orders.map(({ order }) => ({
      number: order.order.orderNumber,
      total: order.order.total.toFixed(2),
      stage: order.stage,
      code: receiptCode(
        process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
        order.fingerprint,
        order.tokenHash,
      ),
    })),
  };
}
export type Shopper = Awaited<ReturnType<typeof shopper>>;
