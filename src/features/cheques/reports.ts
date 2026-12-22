import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ChequeStatus, ChequeType, Prisma } from "@/generated/prisma/client";
import { date, day, days, open, sum } from "./rules";
import { today, rules } from "./config";
import type { Key, labels } from "./labels";
export type Query = Record<string, string>;
export async function filters(q: Query) {
  const now = day(today()),
    end = new Date(+now + 86400000 * Math.max(...(await rules()).thresholds));
  const awaiting = { status: { in: open.filter((s) => s !== "DEPOSITED") } };
  const periods = {
    soon: { ...awaiting, deadline: { gte: now, lte: end } },
    late: { ...awaiting, deadline: { lt: now } },
    delay: { ...awaiting, planned: { lt: now } },
    plannedSoon: { ...awaiting, planned: { gte: now, lte: end } },
    pending: { type: ChequeType.RECEIVED, status: { in: [...open] } },
  };
  const match = (v: string) => ({
    contains: v.slice(0, 120),
    mode: "insensitive" as const,
  });
  const parse = (v: string) =>
    z.iso.date().safeParse(v).success ? day(v) : undefined;
  const where: Prisma.ChequeWhereInput = {
    type: z.enum(ChequeType).safeParse(q.type).data,
    status: z.enum(ChequeStatus).safeParse(q.status).data,
    issueDate: { gte: parse(q.from), lte: parse(q.to) },
    bank: q.bank ? match(q.bank) : undefined,
    AND: [
      ...(Object.hasOwn(periods, q.period)
        ? [periods[q.period as keyof typeof periods]]
        : []),
      ...(q.party
        ? [
            {
              OR: [
                { customer: { name: match(q.party) } },
                { supplier: { name: match(q.party) } },
              ],
            },
          ]
        : []),
    ],
    OR: q.q
      ? [
          { reference: match(q.q) },
          { number: match(q.q) },
          { bank: match(q.q) },
        ]
      : undefined,
  };
  return { where, periods };
}
export const columns: Key[] = [
  "number",
  "party",
  "bank",
  "amount",
  "type",
  "issueDate",
  "planned",
  "deadline",
  "days",
  "allocated",
  "remaining",
  "status",
  "reference",
];
export async function report(
  q: Query,
  t: ReturnType<typeof labels>,
  page: number,
  take: number,
) {
  const { where } = await filters(q);
  const sort = ["amount", "issueDate", "deadline", "planned", "bank"].includes(
    q.sort,
  )
    ? q.sort
    : "createdAt";
  const rows = await prisma.cheque.findMany({
    where,
    include: {
      attachments: {
        where: { kind: { in: ["front", "back"] } },
        orderBy: [{ kind: "desc" }, { createdAt: "desc" }],
        select: { id: true },
        take: 1,
      },
      customer: { select: { name: true } },
      supplier: { select: { name: true } },
      allocations: {
        where: { phase: { in: ["POSTED", "PENDING"] } },
        select: { amount: true },
      },
    },
    orderBy: [{ [sort]: q.asc ? "asc" : "desc" }, { id: "asc" }],
    take,
    skip: (page - 1) * take,
  });
  const now = today();
  return rows.map((c) => {
    const allocated = sum(c.allocations.map((a) => a.amount));
    const waiting = ["RECEIVED", "ISSUED", "PENDING_DEPOSIT"].includes(
      c.status,
    );
    const left = days(date(c.deadline), now);
    return {
      id: c.id,
      imageUrl: c.attachments[0]
        ? "/api/cheques/files?id=" + c.attachments[0].id
        : null,
      values: [
        c.number,
        c.customer?.name ?? c.supplier?.name ?? "",
        c.bank,
        c.amount.toFixed(2),
        t[c.type],
        date(c.issueDate),
        date(c.planned) +
          (waiting && c.planned && date(c.planned) < now
            ? " • " + t.delay
            : ""),
        date(c.deadline),
        waiting ? (left < 0 ? t.late + " " : "") + left : "—",
        allocated.toFixed(2),
        c.amount.minus(allocated).toFixed(2),
        t[c.status],
        c.reference,
      ],
    };
  });
}
