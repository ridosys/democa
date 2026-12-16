import { expire } from "@/features/store/transactions";
import { prisma } from "@/lib/prisma";
export async function POST(request: Request) {
  if (
    !process.env.STORE_CRON_SECRET ||
    request.headers.get("authorization") !==
      "Bearer " + process.env.STORE_CRON_SECRET
  )
    return new Response(null, { status: 403 });
  await prisma.storeThrottle.deleteMany({
    where: { until: { lt: new Date() } },
  });
  return Response.json({ released: await expire() });
}
