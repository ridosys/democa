"use server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { access } from "./access";
import { active, day, moves } from "./rules";
import { rules, presentation } from "./config";
import { reserve, settle } from "./ledger";
import { ChequeStatus } from "@/generated/prisma/enums";

import { field, money, optionalDate, details } from "./schema";
const base = z.object({
  id: field,
  version: z.coerce.number().int().nonnegative(),
});
const edit = z.object({
  planned: optionalDate,
  notes: z.string().trim().max(2000),
});
export async function save(form: FormData) {
  const user = await access();
  if (!user?.manage) return false;
  const raw = Object.fromEntries(form);
  let asset: string | undefined;
  if (raw.op === "create" && raw.front) {
    const { imageData, uploadImage } = await import("./images");
    const url = await imageData(raw.front).catch(() => null);
    if (!url) return "imageInvalid";
    try {
      asset = await uploadImage(url);
    } catch {
      return "imageFailed";
    }
  }
  try {
    await prisma.$transaction(
      async (tx) => {
        const actorId = user.id;
        const event = {
          actorId,
          notes: z
            .string()
            .max(2000)
            .parse(raw.notes ?? ""),
        };
        if (raw.op === "create" || raw.op === "edit") {
          const amounts = z.record(field, money).parse(
            Object.fromEntries(
              Array.from(form.entries())
                .filter(([k, v]) => k.startsWith("alloc.") && v)
                .map(([k, v]) => [k.slice(6), v]),
            ),
          );
          const alias = z
            .string()
            .trim()
            .max(60)
            .regex(/^(?!.*[0-9]{5}).*$/)
            .parse(raw.bankAccount ?? "");
          const changes = {
            ...edit.parse(raw),
            bankAccountId: alias
              ? (
                  await tx.chequeBankAccount.upsert({
                    where: { alias },
                    create: { alias },
                    update: {},
                  })
                ).id
              : null,
          };
          if (raw.op === "create") {
            const { party, issueDate, ...input } = details.parse(raw);
            const incoming = input.type === "RECEIVED";
            const config = await rules(tx);
            const c = await tx.cheque.create({
              data: {
                ...changes,
                ...input,
                issueDate: day(issueDate),
                deadline: presentation(issueDate, input.country, config),
                customerId: incoming ? party : null,
                supplierId: incoming ? null : party,
                status: input.type,
                attachments: asset
                  ? { create: { actorId, asset, kind: "front" } }
                  : undefined,
                createdById: actorId,
                updatedById: actorId,
                events: {
                  create: { ...event, status: input.type, reason: "CREATE" },
                },
              },
            });
            await reserve(tx, c, amounts);
          } else {
            const where = base.parse(raw);
            const c = await tx.cheque.update({
              where,
              data: {
                ...changes,
                version: { increment: 1 },
                updatedById: actorId,
              },
            });
            if (!active(c.status)) throw Error();
            await tx.chequeAllocation.updateMany({
              where: { chequeId: c.id, phase: "PENDING" },
              data: { phase: "RELEASED" },
            });
            await reserve(tx, c, amounts);
            await tx.chequeStatusHistory.create({
              data: {
                ...event,
                chequeId: c.id,
                previous: c.status,
                status: c.status,
                reason: "EDIT",
              },
            });
          }
          return;
        }
        const where = base.parse(raw);
        const c = await tx.cheque.findUniqueOrThrow({ where });
        const status = z.enum(ChequeStatus).parse(raw.op);
        const reverse = c.status === "CLEARED";
        if (!moves[c.status].includes(status) || (reverse && !user.reverse))
          throw Error();
        const reason = z.string().trim().max(160).parse(raw.reason ?? "");
        const now = new Date();
        await tx.cheque.update({
          where,
          data: {
            status,
            version: { increment: 1 },
            updatedById: actorId,
            ...(status === "DEPOSITED"
              ? { deposited: now }
              : status === "CLEARED"
                ? { cleared: now }
                : status === "BOUNCED"
                  ? { rejection: reason || null, rejected: now }
                  : {}),
            events: {
              create: { ...event, previous: c.status, status, reason },
            },
          },
        });
        if (status === "CLEARED" || reverse) {
          const rows = await tx.chequeAllocation.findMany({
            where: { chequeId: c.id, phase: reverse ? "POSTED" : "PENDING" },
          });
          await settle(tx, c, rows, reverse, actorId);
        } else if (status === "BOUNCED" || status === "CANCELLED") {
          await tx.chequeAllocation.updateMany({
            where: { chequeId: c.id, phase: "PENDING" },
            data: { phase: "RELEASED" },
          });
        }
        if (status === "BOUNCED" || status === "CLEARED")
          await tx.chequeAlert.create({
            data: { id: c.id + ":" + c.version, chequeId: c.id, kind: status },
          });
      },
      { isolationLevel: "Serializable", timeout: 20000 },
    );
  } catch {
    if (asset) {
      const { removeImage } = await import("./images");
      await removeImage(asset).catch(() =>
        console.warn("Cheque image cleanup failed"),
      );
    }
    return false;
  }
  revalidatePath("/dashboard", "layout");
  return true;
}

export async function eligible(customerId: string) {
  if (!(await access())?.manage || !field.safeParse(customerId).success)
    return [];
  const rows = await prisma.cheque.findMany({
    where: {
      customerId,
      status: { in: ["RECEIVED", "PENDING_DEPOSIT", "DEPOSITED"] },
    },
    select: {
      id: true,
      bank: true,
      number: true,
      amount: true,
      version: true,
      allocations: { where: { phase: "PENDING" }, select: { amount: true } },
    },
  });
  return rows.flatMap((r) => {
    const free = r.allocations.reduce((v, a) => v.minus(a.amount), r.amount);
    return free.gt(0)
      ? [
          {
            id: r.id,
            version: r.version,
            label: r.bank + " #" + r.number + " · " + free.toFixed(2) + " MAD",
          },
        ]
      : [];
  });
}
