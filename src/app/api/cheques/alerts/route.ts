import type { Prisma } from "@/generated/prisma/client";
import { access } from "@/features/cheques/access";
import { reminders, reminderFilter } from "@/features/cheques/reminders";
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
      const alerts: { id: string; kind: string; chequeId: string }[] =
        reminders(c, now, config.thresholds).map(({ id, kind, chequeId }) => ({
          id,
          kind,
          chequeId,
        }));
      if (days(now, date(c.createdAt)) >= config.stale)
        alerts.push({ id: c.id + ":stale:", kind: "stale", chequeId: c.id });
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

export async function GET() {
  if (!(await access())) return new Response(null, { status: 403 });
  const { thresholds } = await rules();
  const now = today();
  const fields = {
    reference: true,
    number: true,
    amount: true,
    currency: true,
    type: true,
    holder: true,
    beneficiary: true,
    customer: { select: { name: true } },
    supplier: { select: { name: true } },
  } as const;
  function details(c: Prisma.ChequeGetPayload<{ select: typeof fields }>) {
    return {
      reference: c.reference,
      number: c.number,
      amount: c.amount.toString(),
      currency: c.currency,
      party:
        c.customer?.name ??
        c.supplier?.name ??
        (c.type === "RECEIVED" ? c.holder : c.beneficiary),
    };
  }
  // Recompute date reminders from current cheques so rescheduling or processing
  // removes obsolete alerts, even between scheduled job runs.
  const [due, events] = await Promise.all([
    prisma.cheque.findMany({
      where: reminderFilter(now, thresholds),
      select: {
        ...fields,
        id: true,
        deadline: true,
        planned: true,
        status: true,
      },
      orderBy: { id: "asc" },
    }),
    prisma.chequeAlert.findMany({
      where: {
        createdAt: { gte: new Date(Date.now() - 86400000) },
        OR: [
          { kind: "stale", cheque: { status: { in: [...open] } } },
          { kind: "CLEARED", cheque: { status: "CLEARED" } },
          { kind: "BOUNCED", cheque: { status: "BOUNCED" } },
        ],
      },
      select: {
        id: true,
        kind: true,
        chequeId: true,
        createdAt: true,
        cheque: { select: fields },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 30,
    }),
  ]);
  const active = due
    .flatMap((c) =>
      reminders(c, now, thresholds).map((r) => ({ ...r, cheque: details(c) })),
    )
    .sort((a, b) => a.remaining - b.remaining);
  const alerts = [
    ...active,
    ...events.map(({ createdAt, cheque, ...event }) => ({
      ...event,
      cheque: details(cheque),
      target: new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Africa/Casablanca",
      }).format(createdAt),
      remaining: null,
    })),
  ];
  return Response.json(alerts, { headers: { "Cache-Control": "no-store" } });
}
