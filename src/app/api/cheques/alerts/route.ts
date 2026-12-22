import { hasFeature } from "@/lib/features";
import { prisma } from "@/lib/prisma";
import { rules, today } from "@/features/cheques/config";
import { date, days, open } from "@/features/cheques/rules";

export async function POST(req: Request) {
  const secret = process.env.CHEQUE_CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret)
    return new Response(null, { status: 403 });
  if (!(await hasFeature("CHEQUES"))) return Response.json({ count: 0 });
  const config = await rules(),
    now = today();
  let count = 0,
    cursor = "";
  for (;;) {
    const rows = await prisma.cheque.findMany({
      where: { status: { in: [...open] }, id: { gt: cursor } },
      orderBy: { id: "asc" },
      take: 300,
      select: {
        id: true,
        status: true,
        deadline: true,
        planned: true,
        createdAt: true,
        version: true,
      },
    });
    if (!rows.length) break;
    const data = rows.flatMap((c) => {
      const alerts: { id: string; kind: string; chequeId: string }[] = [];
      function add(kind: string, key: string) {
        alerts.push({ id: [c.id, kind, key].join(":"), kind, chequeId: c.id });
      }
      if (days(now, date(c.createdAt)) >= config.stale) add("stale", "");
      if (c.status !== "DEPOSITED") {
        for (const [target, soon, late] of [
          [date(c.deadline), "soon", "late"],
          [date(c.planned), "plannedSoon", "delay"],
        ]) {
          if (!target) continue;
          const n = days(target, now);
          if (n < 0) add(late, target);
          else if (!n || config.thresholds.includes(n))
            add(soon, target + ":" + n);
        }
      }
      return alerts;
    });
    if (data.length)
      count += (
        await prisma.chequeAlert.createMany({ data, skipDuplicates: true })
      ).count;
    cursor = rows[rows.length - 1].id;
  }
  return Response.json({ count });
}


import { access } from "@/features/cheques/access";
export async function GET() {
  if (!(await access())) return new Response(null, { status: 403 });
  const alerts = await prisma.chequeAlert.findMany({
    where: { createdAt: { gte: new Date(Date.now() - 86400000) } },
    select: { id: true, kind: true, chequeId: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 30,
  });
  return Response.json(alerts, { headers: { "Cache-Control": "no-store" } });
}
