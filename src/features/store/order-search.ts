import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { trackingCodePattern } from "./tracking-code";
import { buyerPhone, hash } from "./transactions";

export async function orderFilter(
  query: string,
  coupon: string,
): Promise<Prisma.WebOrderWhereInput> {
  const scope = coupon ? { coupon: { code: coupon } } : {};
  const term = query.trim();
  if (!term) return scope;
  // Prisma's PostgreSQL string filters use LIKE. Treat user input literally.
  const literal = term.replace(/[\\%_]/g, "\\$&");
  const exact = await prisma.webOrder.findFirst({
    where: { order: { orderNumber: { equals: literal, mode: "insensitive" } } },
    select: { orderId: true },
  });
  if (exact) return { ...scope, orderId: exact.orderId };
  const contains = { contains: literal, mode: "insensitive" } as const;
  const phone = /^[+\d()\s-]+$/.test(term) ? buyerPhone(term) : "";
  return {
    ...scope,
    OR: [
      { order: { orderNumber: contains } },
      { tracking: contains },
      ...(trackingCodePattern.test(term) ? [{ tokenHash: hash(term) }] : []),
      { order: { customerName: contains } },
      { order: { customerPhone: { contains: phone || literal } } },
      { coupon: { code: contains } },
    ],
  };
}
