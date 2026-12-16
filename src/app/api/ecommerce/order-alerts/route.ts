import { auth } from "@/lib/auth";
import { getEffectivePermissions } from "@/lib/permissions";
import { hasFeature } from "@/lib/features";
import { prisma } from "@/lib/prisma";
import {
  canReceiveOrders,
  type OrderSnapshot,
} from "@/features/store/order-alerts";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return new Response(null, { status: 401 });
  const [enabled, permissions] = await Promise.all([
    hasFeature("ECOMMERCE"),
    getEffectivePermissions(session.user.id),
  ]);
  if (!canReceiveOrders(enabled, permissions))
    return new Response(null, { status: 403 });

  // One consistent snapshot. No buyer information or order contents leave the server.
  const [snapshot] = await prisma.$queryRaw<
    { numbers: string[]; otherPending: number }[]
  >`
    SELECT ARRAY(
      SELECT o."orderNumber" FROM "WebOrder" w JOIN "Order" o ON o.id=w."orderId"
      WHERE w.stage='PENDING' AND w."releasedAt" IS NULL AND w."consumedAt" IS NULL
      AND (w.expires IS NULL OR w.expires > CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
      ORDER BY o."createdAt", o.id
    ) AS numbers,
    (SELECT COUNT(*)::int FROM "Order" WHERE status='PENDING' AND source <> 'ECOMMERCE') AS "otherPending"
  `;
  return Response.json(
    {
      numbers: snapshot.numbers,
      totalPending: snapshot.otherPending + snapshot.numbers.length,
    } satisfies OrderSnapshot,
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
