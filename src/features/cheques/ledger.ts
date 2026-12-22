import { details, money } from "./schema";
import { z } from "zod";
import { rules, presentation } from "./config";

import {
  Prisma,
  type Cheque,
  type ChequeAllocation,
} from "@/generated/prisma/client";
import { sum, day, active } from "./rules";
type Tx = Prisma.TransactionClient;
type Party = Pick<Cheque, "customerId" | "supplierId">;
export async function documents(tx: Tx, p: Party, exclude?: string) {
  const pending = {
    where: { phase: "PENDING" as const, chequeId: { not: exclude } },
    select: { amount: true },
  };
  const common = { paymentStatus: { not: "PAID" as const } };
  const include = { chequeAllocations: pending };
  const orderBy = [{ createdAt: "asc" as const }, { id: "asc" as const }];
  const rows = p.customerId
    ? await tx.invoice.findMany({
        where: { customerId: p.customerId, ...common },
        include,
        orderBy,
      })
    : await tx.purchaseOrder.findMany({
        where: { supplierId: p.supplierId!, status: "RECEIVED", ...common },
        include,
        orderBy,
      });
  return rows.map((r) => {
    const reserved = sum(r.chequeAllocations.map((a) => a.amount));
    const debt = r.total.minus(r.paidAmount);
    return {
      id: r.id,
      number: "invoiceNumber" in r ? r.invoiceNumber : r.orderNumber,
      date: r.createdAt.toISOString().slice(0, 10),
      total: r.total.toFixed(2),
      paid: r.paidAmount.toFixed(2),
      reserved: reserved.toFixed(2),
      debt: debt.toFixed(2),
      available: debt.minus(reserved).toFixed(2),
      status: r.paymentStatus,
    };
  });
}
// Lock the document before checking availability. Even a pending hold updates
// its row version so competing serializable reservations cannot both commit.
export async function reserve(
  tx: Tx,
  c: Cheque,
  amounts: Record<string, string>,
) {
  if (sum(Object.values(amounts)).gt(c.amount)) throw Error();
  const incoming = !!c.customerId;
  for (const id of Object.keys(amounts).sort()) {
    const amount = new Prisma.Decimal(amounts[id]);
    if (amount.isZero()) continue;
    const doc = incoming
      ? await tx.invoice.update({
          where: { id, customerId: c.customerId! },
          data: { updatedAt: new Date() },
        })
      : await tx.purchaseOrder.update({
          where: { id, supplierId: c.supplierId!, status: "RECEIVED" },
          data: { updatedAt: new Date() },
        });
    const target = incoming ? { invoiceId: id } : { purchaseId: id };
    const held = await tx.chequeAllocation.aggregate({
      where: { ...target, phase: "PENDING" },
      _sum: { amount: true },
    });
    if (
      amount.lte(0) ||
      doc.total
        .minus(doc.paidAmount)
        .minus(held._sum.amount ?? 0)
        .lt(amount)
    )
      throw Error();
    await tx.chequeAllocation.create({
      data: { ...target, amount, chequeId: c.id },
    });
  }
}
export async function settle(
  tx: Tx,
  c: Cheque,
  rows: ChequeAllocation[],
  reverse: boolean,
  actorId: string,
) {
  const sign = reverse ? -1 : 1;
  const phase = reverse ? "POSTED" : "PENDING";
  for (const a of rows) {
    await tx.chequeAllocation.update({
      where: { id: a.id, phase },
      data: { phase: reverse ? "REVERSED" : "POSTED" },
    });
    const payment = {
      amount: a.amount.times(sign),
      method: "CHEQUE" as const,
      note: c.reference,
      chequeAllocationId: a.id,
    };
    const doc = a.invoiceId
      ? await tx.invoice.findUniqueOrThrow({
          where: { id: a.invoiceId, customerId: c.customerId! },
        })
      : await tx.purchaseOrder.findUniqueOrThrow({
          where: {
            id: a.purchaseId!,
            supplierId: c.supplierId!,
            status: "RECEIVED",
          },
        });
    const paidAmount = doc.paidAmount.plus(payment.amount);
    if (paidAmount.lt(0) || paidAmount.gt(doc.total)) throw Error();
    const data = {
      paidAmount,
      paymentStatus: paidAmount.eq(doc.total)
        ? ("PAID" as const)
        : paidAmount.isZero()
          ? ("UNPAID" as const)
          : ("PARTIALLY_PAID" as const),
    };
    if (a.invoiceId) {
      await tx.payment.create({ data: { ...payment, invoiceId: doc.id } });
      await tx.invoice.update({ where: { id: doc.id }, data });
    } else {
      await tx.supplierPayment.create({
        data: { ...payment, purchaseOrderId: doc.id },
      });
      await tx.purchaseOrder.update({ where: { id: doc.id }, data });
    }
  }
  const change = c.amount.minus(sum(rows.map((a) => a.amount))).times(sign);
  if (change.isZero()) return;
  const data = { balance: { increment: change } };
  const note = c.reference;
  if (c.customerId) {
    const { balance } = await tx.customer.update({
      where: { id: c.customerId },
      data,
    });
    await tx.customerBalanceHistory.create({
      data: {
        customerId: c.customerId,
        previousBalance: balance.minus(change),
        newBalance: balance,
        change,
        note,
        reason: reverse ? "BALANCE_RETURNED" : "OVERPAYMENT_CREDIT",
      },
    });
  } else {
    const { balance } = await tx.supplier.update({
      where: { id: c.supplierId! },
      data,
    });
    await tx.supplierBalanceHistory.create({
      data: {
        supplierId: c.supplierId!,
        previousBalance: balance.minus(change),
        newBalance: balance,
        change,
        note,
        reference: note,
        createdById: actorId,
        reason: reverse ? "PAYMENT_DELETED" : "PURCHASE_PAYMENT",
      },
    });
  }
}

// Invoked inside the invoice transaction after confirmed tenders have posted.
export async function invoiceCheque(
  tx: Tx,
  actorId: string,
  invoiceId: string,
  customerId: string,
  raw: unknown,
) {
  const { amount, id, version } = z
    .object({
      amount: money,
      id: z.string(),
      version: z.number().int().optional(),
    })
    .parse(raw);
  const amounts = { [invoiceId]: amount };
  if (new Prisma.Decimal(amount).lte(0)) throw Error();
  if (id) {
    if (version === undefined) throw Error();
    const c = await tx.cheque.update({
      where: { id, customerId, version },
      data: { version: { increment: 1 }, updatedById: actorId },
    });
    if (!active(c.status)) throw Error();
    const held = await tx.chequeAllocation.aggregate({
      where: { chequeId: id, phase: "PENDING" },
      _sum: { amount: true },
    });
    if (c.amount.minus(held._sum.amount ?? 0).lt(amount)) throw Error();
    await reserve(tx, c, amounts);
    await tx.chequeStatusHistory.create({
      data: {
        chequeId: id,
        previous: c.status,
        status: c.status,
        reason: "EDIT",
        actorId,
        notes: invoiceId,
      },
    });
    return;
  }
  const input = details.omit({ party: true, type: true }).parse(raw);
  const config = await rules(tx);
  const c = await tx.cheque.create({
    data: {
      ...input,
      issueDate: day(input.issueDate),
      deadline: presentation(input.issueDate, input.country, config),
      type: "RECEIVED",
      customerId,
      status: "RECEIVED",
      createdById: actorId,
      updatedById: actorId,
      events: { create: { status: "RECEIVED", reason: "CREATE", actorId } },
    },
  });
  await reserve(tx, c, amounts);
}
